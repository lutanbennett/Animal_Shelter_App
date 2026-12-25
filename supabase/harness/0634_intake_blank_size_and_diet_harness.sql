-- Harness for 0634. Rolled back; success is the final message.
-- Scoping: sets claims for an Admin as 'authenticated', not anon; proves nothing about anon (record_intake is not granted to anon).
-- Run: node scripts/run-harness.mjs supabase/harness/0634_intake_blank_size_and_diet_harness.sql
begin;
do $$
declare sh uuid; v_admin uuid; r1 residents; r2 residents; n int; d uuid;
begin
  select id into sh from shelters where key = 'lanna' limit 1;
  if sh is null then select id into sh from shelters limit 1; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  for v_admin in select distinct user_id from user_roles loop
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
    set local role authenticated;
    exit when (select has_permission('resident.register'));
    reset role; v_admin := null;
  end loop;
  if v_admin is null then raise exception 'SETUP: no login holds resident.register on dev'; end if;
  r1 := record_intake('Harness Blank', current_date);
  if r1.size is not null then raise exception 'FAIL 1: size should be null'; end if;
  select count(*) into n from resident_diets where resident_id = r1.id;
  if n <> 0 then raise exception 'FAIL 2: blank diet wrote a row'; end if;
  select id into d from diets limit 1;
  r2 := record_intake('Harness Large', current_date, p_size => 'Large', p_diet_id => d);
  if r2.size <> 'Large' then raise exception 'FAIL 3: sized animal changed'; end if;
  reset role;
  select count(*) into n from resident_diets where resident_id = r2.id;
  if n <> 1 then raise exception 'FAIL 4: diet row missing for dieted animal'; end if;
  raise exception 'PASS: blank size and diet intake ok, sized+dieted unchanged';
end $$;
rollback;
