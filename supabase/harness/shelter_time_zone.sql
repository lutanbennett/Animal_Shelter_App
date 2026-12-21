-- #regst t7 (0597): shelter_time_zone() reads the caller's shelter. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/shelter_time_zone.sql   (passes by raising 'HARNESS OK shelter_time_zone')
-- Uses role=anon with an x-shelter-id header (as shelter_logo.sql does), so it proves the signed-out path too.
begin;
do $$
declare ny uuid; sy uuid; th uuid; z text; d date; nyd date; syd date; thd date;
  m timestamptz := '2026-12-20 18:00:00+00';
begin
  insert into public.shelters (key, name, time_zone) values ('zz-tz-ny', 'ZZ tz NY', 'America/New_York') returning id into ny;
  insert into public.shelters (key, name, time_zone) values ('zz-tz-sy', 'ZZ tz Sydney', 'Australia/Sydney') returning id into sy;
  insert into public.shelters (key, name) values ('zz-tz-th', 'ZZ tz Thai') returning id into th;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', th)::text, true);
  if public.shelter_time_zone() <> 'Asia/Bangkok' then raise exception 'Thai shelter changed: %', public.shelter_time_zone(); end if;
  thd := (m at time zone public.shelter_time_zone())::date;
  perform set_config('request.headers', json_build_object('x-shelter-id', ny)::text, true);
  if public.shelter_time_zone() <> 'America/New_York' then raise exception 'NY: %', public.shelter_time_zone(); end if;
  nyd := public.shelter_date(m);
  perform set_config('request.headers', json_build_object('x-shelter-id', sy)::text, true);
  if public.shelter_time_zone() <> 'Australia/Sydney' then raise exception 'Sydney: %', public.shelter_time_zone(); end if;
  syd := public.shelter_date(m);
  -- report section I, P3: one instant 18:00Z on 20 Dec: Bangkok 21, New York 20, Sydney 21
  if thd <> '2026-12-21' or nyd <> '2026-12-20' or syd <> '2026-12-21' then
    raise exception 'P3 wrong: th %, ny %, sy %', thd, nyd, syd; end if;
  perform set_config('request.headers', '{}', true);
  if public.shelter_time_zone() <> 'Asia/Bangkok' then raise exception 'no-shelter fallback: %', public.shelter_time_zone(); end if;
  reset role;
  if (select provolatile from pg_proc where proname = 'shelter_time_zone' and pronamespace = 'public'::regnamespace) <> 's' then
    raise exception 'not STABLE'; end if;
  raise exception 'HARNESS OK shelter_time_zone';
end $$;
rollback;
