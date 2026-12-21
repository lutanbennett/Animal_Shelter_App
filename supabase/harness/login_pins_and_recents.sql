-- #ainav t1 (0598): login_pins / login_recent_visits. A login sees only its own rows, only while Admin; anon sees nothing;
-- another shelter's header sees nothing; the recent list caps at 20 and a revisit refreshes instead of duplicating. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/login_pins_and_recents.sql   (passes by raising 'HARNESS OK pins and recents')
begin;
do $$
declare adm uuid; oth uuid; sh uuid; sh2 uuid; n int; failed boolean; i int;
begin
  select ur.user_id, ur.shelter_id into adm, sh from public.user_roles ur join public.roles r on r.id = ur.role_id where r.is_admin limit 1;
  if adm is null then raise exception 'no Admin login on dev to test with'; end if;
  select ur.user_id into oth from public.user_roles ur join public.roles r on r.id = ur.role_id
    where not r.is_admin and ur.shelter_id = sh and ur.user_id <> adm limit 1;
  select id into sh2 from public.shelters where id <> sh limit 1;

  -- Admin writes and reads its own
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  insert into public.login_pins (card_key) values ('zz_card_a');
  for i in 1..25 loop
    insert into public.login_recent_visits (route, visited_at) values ('/zz/' || i, now() - ((30 - i) || ' minutes')::interval);
  end loop;
  select count(*) into n from public.login_recent_visits;
  if n <> 20 then raise exception 'recent cap: expected 20, got %', n; end if;
  if exists (select 1 from public.login_recent_visits where route = '/zz/1') then raise exception 'oldest was not pruned'; end if;
  insert into public.login_recent_visits (route) values ('/zz/25') on conflict (user_id, route) do update set visited_at = now();
  select count(*) into n from public.login_recent_visits where route = '/zz/25';
  if n <> 1 then raise exception 'revisit duplicated'; end if;

  -- a non-Admin login sees none of it, and cannot write
  if oth is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', oth, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    select count(*) into n from public.login_pins; if n <> 0 then raise exception 'non-admin saw % pins', n; end if;
    failed := false;
    begin insert into public.login_pins (card_key) values ('zz_card_b'); exception when others then failed := true; end;
    if not failed then raise exception 'non-admin could insert a pin'; end if;
  end if;

  -- Admin on another shelter's header sees nothing
  if sh2 is not null then
    perform set_config('request.claims_dummy', '1', true);
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', sh2)::text, true);
    select count(*) into n from public.login_pins; if n <> 0 then raise exception 'other shelter saw % pins', n; end if;
  end if;

  -- anon: no grant at all
  reset role; set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin perform 1 from public.login_pins; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon could read login_pins'; end if;
  reset role;
  raise exception 'HARNESS OK pins and recents';
end $$;
rollback;
