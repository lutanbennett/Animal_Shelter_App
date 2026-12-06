-- #rcode deliverable 1: a lookup by code is shelter-scoped when two shelters hold the same code. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0492_resident_code_lookup_scoping.sql
-- Sets request.jwt.claims role=anon (and authenticated) with an x-shelter-id header, so the per-shelter policies (0392) and the
-- public view (0391) really apply; see docs/decisions/2026-11-22-scoping-harness-claims.md.
begin;
do $$
declare a uuid; b uuid; seen text; n int;
begin
  insert into shelters (key, name) values ('zz-rscope-a', 'ZZ A') returning id into a;
  insert into shelters (key, name) values ('zz-rscope-b', 'ZZ B') returning id into b;
  insert into residents (name, species, shelter_id, resident_code, is_public_visible) values ('zz animal A', 'Dog', a, 'R-0001', true);
  insert into residents (name, species, shelter_id, resident_code, is_public_visible) values ('zz animal B', 'Dog', b, 'R-0001', true);

  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select string_agg(name, ',') into seen from public.public_resident_cards where resident_code = 'R-0001';
  if seen is distinct from 'zz animal A' then raise exception 'anon card lookup on A returned: %', seen; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  select string_agg(name, ',') into seen from public.public_resident_cards where resident_code = 'R-0001';
  if seen is distinct from 'zz animal B' then raise exception 'anon card lookup on B returned: %', seen; end if;
  perform set_config('request.headers', '{}', true);
  select count(*) into n from public.public_resident_cards where resident_code = 'R-0001';
  if n <> 0 then raise exception 'anon with no header read % cards', n; end if;
  reset role;

  -- the residents table itself, as a signed-in (authenticated) caller, no shelter header on the wrong shelter
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',gen_random_uuid(),'aal','aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select string_agg(name, ',') into seen from public.residents where resident_code = 'R-0001';
  reset role;
  if seen is not null and seen <> 'zz animal A' then raise exception 'authenticated on A read: %', seen; end if;
  raise exception 'HARNESS OK rcode scoping (authenticated on A saw: %)', coalesce(seen, 'nothing (no card held)');
end $$;
