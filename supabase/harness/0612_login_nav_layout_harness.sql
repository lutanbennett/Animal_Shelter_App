-- Harness for 0612_login_nav_layout.sql. Rolled back. Run: node scripts/run-harness.mjs supabase/harness/0612_login_nav_layout_harness.sql
-- Claims carry role=authenticated (not the trusted caller), so RLS runs. Logins are two users on the dev shelter.
begin;
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); n int; sh uuid := (select id from shelters limit 1);
begin
  insert into auth.users (id, email) values (a, 'h-a@example.invalid'), (b, 'h-b@example.invalid');
  insert into login_nav_layout (user_id, shelter_id, route, hub, is_replica) values (a, sh, '/x', 'money', false), (a, sh, '/x', 'place', true);
  begin
    insert into login_nav_layout (user_id, shelter_id, route, hub, is_replica) values (a, sh, '/x', 'people', false);
    raise exception 'FAIL two originals accepted';
  exception when unique_violation then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  set local role authenticated;
  select count(*) into n from login_nav_layout; if n <> 0 then raise exception 'FAIL b reads % rows of a', n; end if;
  begin insert into login_nav_layout (user_id, route, hub) values (a, '/y', 'money'); raise exception 'FAIL b wrote for a';
  exception when insufficient_privilege then null; end;
  insert into login_nav_layout (user_id, route, hub) values (b, '/y', 'money');
  select count(*) into n from login_nav_layout; if n <> 1 then raise exception 'FAIL b sees % rows', n; end if;
  delete from login_nav_layout where user_id = a; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL b deleted a'; end if;
  reset role;
  raise exception 'ALL PASSED (rolled back)';
end $$;
rollback;
