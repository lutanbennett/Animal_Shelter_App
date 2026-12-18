-- Proves 0567: the table is service-role only. Sets role + request.jwt.claims + x-shelter-id (an authenticated login, not a trusted caller).
-- Does NOT prove the app half (the server action); it proves no direct client read or write reaches the table at any shelter.
begin;
do $$
declare a uuid; b uuid; u uuid; n int; ok boolean;
begin
  select id into u from auth.users order by created_at limit 1;
  select id into a from public.shelters order by created_at limit 1;
  select id into b from public.shelters where id <> a order by created_at limit 1;
  if b is null then raise exception 'need two shelters'; end if;
  insert into public.shelter_access_requests (user_id, shelter_id) values (u, b);
  -- the asking login, at the target shelter and at its own
  foreach a in array array[a, b] loop
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
    begin
      select count(*) into n from public.shelter_access_requests;
      raise exception 'authenticated read was allowed (% rows)', n;
    exception when insufficient_privilege then null; end;
    begin
      insert into public.shelter_access_requests (user_id, shelter_id) values (u, a);
      raise exception 'authenticated insert was allowed';
    exception when insufficient_privilege then null; end;
    reset role;
  end loop;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    select count(*) into n from public.shelter_access_requests;
    raise exception 'anon read was allowed';
  exception when insufficient_privilege then null; end;
  reset role;
  select count(*) into n from public.shelter_access_requests where user_id = u and shelter_id = b;
  if n <> 1 then raise exception 'service-side row missing'; end if;
  begin
    insert into public.shelter_access_requests (user_id, shelter_id) values (u, b);
    raise exception 'duplicate pair accepted';
  exception when unique_violation then null; end;
  raise exception 'HARNESS PASSED: no client role can read or write shelter_access_requests; one row per pair';
end $$;
rollback;
