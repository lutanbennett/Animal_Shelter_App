-- Harness for 0638. Rolled back; success is the final message.
-- Scoping: sets claims for a login as 'authenticated', not anon; proves nothing about anon (record_intake is not granted to anon).
-- Run: node scripts/run-harness.mjs supabase/harness/0638_record_intake_owner_harness.sql
begin;
do $$
declare sh uuid; other uuid; v_login uuid; v_zone uuid; v_enc uuid; r residents; v_owner text; v_refused boolean := false;
begin
  select pg_get_userbyid(proowner) into v_owner from pg_proc where oid = (select oid from pg_proc where proname = 'record_intake' and pronamespace = 'public'::regnamespace);
  if v_owner <> 'rls_definer' then raise exception 'FAIL 1: record_intake is owned by %, not rls_definer', v_owner; end if;

  select id into sh from shelters where key = 'lanna' limit 1;
  select id into other from shelters where id <> sh limit 1;
  if sh is null or other is null then raise exception 'SETUP: two shelters are needed'; end if;
  insert into zones (name, shelter_id) values ('Harness zone 0638', other) returning id into v_zone;
  insert into enclosures (name, zone_id, shelter_id) values ('Harness enclosure 0638', v_zone, other) returning id into v_enc;

  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  for v_login in select distinct user_id from user_roles loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_login, 'role', 'authenticated')::text, true);
    set local role authenticated;
    exit when (select has_permission('resident.register'));
    reset role; v_login := null;
  end loop;
  if v_login is null then raise exception 'SETUP: no login holds resident.register on dev'; end if;

  begin
    perform record_intake('Harness Elsewhere', current_date, p_enclosure_id => v_enc);
  exception when others then
    if sqlerrm not like 'Unassigned pseudo-enclosure not found%' then raise exception 'FAIL 2: refused for another reason: %', sqlerrm; end if;
    v_refused := true;
  end;
  if not v_refused then raise exception 'FAIL 3: an intake was placed in another shelter''s enclosure'; end if;

  r := record_intake('Harness Own', current_date, p_new_origin_name => 'Harness origin 0638', p_weight_kg => 9);
  reset role;
  if r.shelter_id <> sh then raise exception 'FAIL 4: the animal belongs to another shelter'; end if;
  if (select e.shelter_id from placement_history p join enclosures e on e.id = p.enclosure_id where p.resident_id = r.id) is distinct from sh then
    raise exception 'FAIL 5: placed in another shelter''s Unassigned';
  end if;
  raise exception 'PASS: record_intake sees only its own shelter, and an ordinary intake still works';
end $$;
rollback;
