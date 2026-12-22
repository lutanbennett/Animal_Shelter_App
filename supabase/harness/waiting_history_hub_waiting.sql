-- #dhlth t6 (0604): a login holding only hub.waiting reads waiting_history; a login with no card reads nothing.
-- Run: node scripts/run-harness.mjs supabase/harness/waiting_history_hub_waiting.sql   (passes by raising 'HARNESS OK waiting history')
-- request.jwt.claims is set with role=authenticated on every probe, so is_trusted_caller() is false and the shelter scope applies.
begin;
do $$
declare u uuid; sh uuid; rid uuid; n int;
begin
  select id into sh from shelters order by created_at limit 1;
  select id into u from auth.users where email is not null order by created_at limit 1;
  delete from public.user_roles where user_id = u;
  insert into public.shelter_waiting_daily (shelter_id, day, total)
    values (sh, (now() at time zone shelter_time_zone())::date, 7)
    on conflict (shelter_id, day) do update set total = 7;
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_hub_only', 'ZZ hub only', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'hub.waiting', 2, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from public.waiting_history(31);
  if n < 1 then raise exception 'hub.waiting login read no history'; end if;
  reset role;

  delete from public.role_permissions where role_id = rid;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from public.waiting_history(31);
  if n <> 0 then raise exception 'a login with no card read % history rows', n; end if;
  reset role;
  raise exception 'HARNESS OK waiting history';
end $$;
rollback;
