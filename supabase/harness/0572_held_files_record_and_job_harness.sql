-- #emhld t7/t13 (0572): what a held file completes. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0572_held_files_record_and_job_harness.sql   (passes by raising 'HARNESS OK held record and job')
begin;
do $$
declare u uuid; a uuid; b uuid; n int; failed boolean; v uuid := gen_random_uuid(); m uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-rec-a', 'ZZ rec A');
  b := public.product_admin_create_shelter('zz-rec-b', 'ZZ rec B');
  reset role;
  delete from public.user_roles where user_id = u;

  set local role service_role;
  perform public.mark_drive_disconnected(a);
  perform public.mark_drive_disconnected(b);
  -- a record file must say which record, and only a record file may
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id) values (a, 'record', 1, 'zz-1');
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'record file without an owner'; end if;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id) values (a, 'bills', 1, 'zz-2', 'clinic_visit', v);
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'bill with a record owner'; end if;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id) values (a, 'record', 1, 'zz-3', 'resident', v);
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'unknown record type'; end if;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, maintenance_id) values (a, 'medical', 1, 'zz-4', gen_random_uuid());
  exception when check_violation or foreign_key_violation then failed := true; end;
  if not failed then raise exception 'job on a medical file'; end if;
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, record_date, record_note)
    values (a, 'record', 1, 'zz-5', 'clinic_visit', v, current_date, 'page 1'), (a, 'record', 1, 'zz-6', 'clinic_visit', v, current_date, null);
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id)
    values (b, 'record', 1, 'zz-7', 'clinic_visit', v);
  reset role;

  -- a login with no card is told 0; Admin of A sees A's two, and B's file is not counted on A
  insert into public.roles (shelter_id, key, name, kind, is_admin)
    select s, 'zz_rec_admin', 'ZZ admin', 'custom', true from unnest(array[a, b]) s
     where not exists (select 1 from public.roles ro where ro.shelter_id = s and ro.is_admin);
  insert into public.user_roles (user_id, role_id, shelter_id) select u, ro.id, ro.shelter_id from public.roles ro where ro.shelter_id in (a, b) and ro.is_admin;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  n := public.record_files_waiting('clinic_visit', v);
  if n <> 2 then raise exception 'Admin on A sees %', n; end if;
  if public.record_files_waiting('resident', v) <> 0 then raise exception 'other type counted'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  if public.record_files_waiting('clinic_visit', v) <> 1 then raise exception 'B count wrong'; end if;
  failed := false;
  begin select count(*) into n from public.held_files; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'a login read held_files'; end if;
  reset role;

  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin perform public.record_files_waiting('clinic_visit', v); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon ran record_files_waiting'; end if;
  reset role;
  raise exception 'HARNESS OK held record and job';
end $$;
rollback;
