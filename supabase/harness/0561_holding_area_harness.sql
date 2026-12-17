-- #emhld t1 (0561): the holding area. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0561_holding_area_harness.sql   (passes by raising 'HARNESS OK holding area')
begin;
do $$
declare u uuid; a uuid; b uuid; n int; failed boolean; since timestamptz; r record; t text;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-hold-a', 'ZZ hold A');
  b := public.product_admin_create_shelter('zz-hold-b', 'ZZ hold B');
  reset role;
  delete from public.user_roles where user_id = u; -- rolled back with everything else

  -- the writer is service_role, as the routes will be
  set local role service_role;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id) values (a, 'bills', 1, 'zz');
  exception when others then failed := sqlerrm = 'held_files.not_disconnected'; end;
  if not failed then raise exception 'held a file while connected'; end if;
  since := public.mark_drive_disconnected(a);
  if public.mark_drive_disconnected(a) is distinct from since then raise exception 'second mark moved the time'; end if;
  perform public.mark_drive_disconnected(b);
  update public.drive_holding set cap_bytes = 100 where shelter_id = a;
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, email_message_id) values (a, 'bills', 60, 'zz-1', 'm#1');
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id) values (a, 'medical', 41, 'zz-2');
  exception when others then failed := sqlerrm = 'held_files.full'; end;
  if not failed then raise exception 'cap not enforced'; end if;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, email_message_id) values (a, 'bills', 1, 'zz-3', 'm#1');
  exception when unique_violation then failed := true; end;
  if not failed then raise exception 'one message held twice'; end if;
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id) values (b, 'medical', 5, 'zz-b1'), (b, 'medical', 5, 'zz-b2');
  update public.drive_holding set disconnected_since = now() - interval '7 days' where shelter_id = b;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id) values (b, 'medical', 1, 'zz-b3');
  exception when others then failed := sqlerrm = 'held_files.expired'; end;
  if not failed then raise exception '7-day limit not enforced'; end if;
  perform public.mark_drive_connected(b);
  if (select disconnected_since from public.drive_holding where shelter_id = b) is not null then raise exception 'reconnect did not clear'; end if;
  if (select count(*) from public.held_files where shelter_id = b) <> 2 then raise exception 'reconnect lost held files'; end if;
  reset role;

  -- a login with no cards: no table, no number
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  foreach t in array array['held_files', 'drive_holding'] loop
    failed := false;
    begin execute format('select count(*) from public.%I', t) into n; exception when insufficient_privilege then failed := true; end;
    if not failed then raise exception 'a login with no cards could query %', t; end if;
  end loop;
  select count(*) into n from public.held_files_summary();
  if n <> 0 then raise exception 'a login with no cards got a count'; end if;
  reset role;

  -- an Admin of both shelters sees the served shelter's count only, and still no rows
  insert into public.roles (shelter_id, key, name, kind, is_admin)
    select s, 'zz_hold_admin', 'ZZ admin', 'custom', true from unnest(array[a, b]) s
     where not exists (select 1 from public.roles ro where ro.shelter_id = s and ro.is_admin);
  insert into public.user_roles (user_id, role_id, shelter_id)
    select u, ro.id, ro.shelter_id from public.roles ro where ro.shelter_id in (a, b) and ro.is_admin;
  set local role authenticated;
  select * into r from public.held_files_summary();
  if r.waiting is distinct from 1 or r.waiting_bytes <> 60 or r.disconnected_since is null or r.cap_bytes <> 100 then
    raise exception 'Admin on A: %', r; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  select * into r from public.held_files_summary();
  if r.waiting is distinct from 2 or r.waiting_bytes <> 10 then raise exception 'Admin on B: %', r; end if;
  failed := false;
  begin select count(*) into n from public.held_files; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'Admin could read held rows'; end if;
  failed := false;
  begin perform public.mark_drive_connected(a); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'a login could mark a shelter connected'; end if;
  reset role;

  -- the public, claiming to be anon on shelter A
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.held_files_summary(); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon ran the summary'; end if;
  failed := false;
  begin select count(*) into n from public.held_files; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon could query held_files'; end if;
  reset role;
  raise exception 'HARNESS OK holding area';
end $$;
rollback;
