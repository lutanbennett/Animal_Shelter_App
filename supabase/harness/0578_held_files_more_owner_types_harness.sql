-- #emhld t17 (0578): the widened owner check, the per-type waiting count, another shelter, and a held resident photo reaching nobody unapproved. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0578_held_files_more_owner_types_harness.sql   (passes by raising 'HARNESS OK held more owner types')
begin;
do $$
declare u uuid; a uuid; b uuid; n int; failed boolean; v uuid := gen_random_uuid(); r uuid; att uuid; t text;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-mo-a', 'ZZ mo A');
  b := public.product_admin_create_shelter('zz-mo-b', 'ZZ mo B');
  reset role;
  delete from public.user_roles where user_id = u;

  set local role service_role;
  perform public.mark_drive_disconnected(a);
  perform public.mark_drive_disconnected(b);
  -- each new type is accepted; an unknown one and the old attachment names are not
  foreach t in array array['blood_test', 'procedure', 'maintenance_job'] loop
    insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id)
      values (a, 'record', 1, 'zz-' || t, t, v);
  end loop;
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, record_folder, record_date, record_profile)
    values (a, 'record', 1, 'zz-rp', 'resident_photo', v, 'Medical', current_date, false);
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id)
    values (b, 'record', 1, 'zz-other', 'blood_test', v);
  foreach t in array array['maintenance', 'resident', 'bill_remittance'] loop
    failed := false;
    begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id) values (a, 'record', 1, 'zz-bad-' || t, t, v);
    exception when check_violation then failed := true; end;
    if not failed then raise exception 'owner type % accepted', t; end if;
  end loop;
  -- a resident photo needs its folder and date; a phase only on a job; the profile wish only on a photo
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id) values (a, 'record', 1, 'zz-nofolder', 'resident_photo', v);
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'photo without folder'; end if;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, record_phase) values (a, 'record', 1, 'zz-ph', 'blood_test', v, 'before');
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'phase on a blood test'; end if;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, record_profile) values (a, 'record', 1, 'zz-pr', 'procedure', v, true);
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'profile wish on a procedure'; end if;
  reset role;

  -- a held resident photo, once filed by the drain (service role), is stamped UNAPPROVED and anon reads nothing of it
  select id into r from public.residents where shelter_id = a limit 1;
  if r is null then
    insert into public.residents (shelter_id, name) values (a, 'ZZ photo dog') returning id into r;
  end if;
  set local role service_role;
  insert into public.attachments (shelter_id, owner_type, owner_id, drive_file_id, file_name, sub_folder, date_taken)
    values (a, 'resident', r, 'zz-drive-photo', 'zz.jpg', 'Adoption', current_date) returning id into att;
  if (select approved_at from public.attachments where id = att) is not null then raise exception 'a drained resident photo was approved on save'; end if;
  reset role;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin select count(*) into n from public.attachments where id = att; if n <> 0 then raise exception 'anon read the held photo'; end if;
  exception when insufficient_privilege then failed := true; end;
  reset role;

  -- counts: a login with no card is told 0; Admin of A sees A's file for each type, B's file is not counted on A
  insert into public.roles (shelter_id, key, name, kind, is_admin)
    select s, 'zz_mo_admin', 'ZZ admin', 'custom', true from unnest(array[a, b]) s
     where not exists (select 1 from public.roles ro where ro.shelter_id = s and ro.is_admin);
  insert into public.user_roles (user_id, role_id, shelter_id) select u, ro.id, ro.shelter_id from public.roles ro where ro.shelter_id in (a, b) and ro.is_admin;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  foreach t in array array['blood_test', 'procedure', 'maintenance_job', 'resident_photo'] loop
    if public.record_files_waiting(t, v) <> 1 then raise exception 'Admin on A: % counted %', t, public.record_files_waiting(t, v); end if;
  end loop;
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  if public.record_files_waiting('blood_test', v) <> 1 then raise exception 'B count wrong'; end if;
  if public.record_files_waiting('procedure', v) <> 0 then raise exception 'B sees A procedure'; end if;
  reset role;
  raise exception 'HARNESS OK held more owner types';
end $$;
rollback;
