-- Can fail: a non-Bangkok zone cannot be mimicked by the function's Bangkok fallback. Ends by raising its result.
begin;
do $$
declare sid uuid; z text; o text;
begin
  select id into sid from public.shelters limit 1;
  update public.shelters set time_zone = 'Europe/London' where id = sid;
  perform set_config('request.headers', json_build_object('x-shelter-id', sid)::text, true);
  perform set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  set local role authenticated;
  z := public.shelter_time_zone();
  if z <> 'Europe/London' then raise exception 'FAIL authenticated got %', z; end if;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  z := public.shelter_time_zone();
  if z <> 'Europe/London' then raise exception 'FAIL anon got %', z; end if;
  reset role;
  select pg_get_userbyid(proowner) into o from pg_proc where oid = 'public.shelter_time_zone()'::regprocedure;
  raise exception 'HARNESS OK: authenticated and anon read Europe/London; owner=%', o;
end $$;
rollback;
