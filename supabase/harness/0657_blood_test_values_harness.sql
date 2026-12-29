-- #cbcch t2 (0657): two shelters cannot see or write each other's blood test values; the card decides; a typed value is kept.
-- Sets request.jwt.claims with a role for every signed-in and anon check. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0657_blood_test_values_harness.sql  (passes by raising 'HARNESS OK blood test values')
begin;
do $$
declare
  u uuid; a uuid; b uuid; ra uuid; rb uuid; ta uuid; tb uuid; res_a uuid; res_b uuid; tt uuid; role_a uuid; role_b uuid;
  n int; failed boolean; v numeric;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-btv-a', 'ZZ btv A');
  b := public.product_admin_create_shelter('zz-btv-b', 'ZZ btv B');
  reset role;
  select id into tt from public.blood_test_types limit 1;
  delete from public.user_roles where user_id = u; -- rolled back with everything else

  -- one resident, test and value per shelter
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  insert into public.residents (shelter_id, name) values (a, 'ZZ dog A') returning id into res_a;
  insert into public.blood_tests (shelter_id, resident_id, blood_test_type_id, date) values (a, res_a, tt, current_date) returning id into ta;
  insert into public.blood_test_values (shelter_id, blood_test_id, analyte, value, unit, value_source) values (a, ta, 'wbc', 7, 'K/uL', 'typed');
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  insert into public.residents (shelter_id, name) values (b, 'ZZ dog B') returning id into res_b;
  insert into public.blood_tests (shelter_id, resident_id, blood_test_type_id, date) values (b, res_b, tt, current_date) returning id into tb;
  insert into public.blood_test_values (shelter_id, blood_test_id, analyte, value, unit, value_source) values (b, tb, 'wbc', 9, 'K/uL', 'extracted');

  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_btv', 'ZZ btv', 'custom') returning id into role_a;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (role_a, 'medical.blood_tests', 2, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, role_a, a);

  -- on A: sees A only, cannot change, delete or add to B
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*), max(value) into n, v from public.blood_test_values;
  if n <> 1 or v <> 7 then raise exception 'A saw % rows, value %', n, v; end if;
  update public.blood_test_values set value = 1 where blood_test_id = tb;
  get diagnostics n = row_count; if n <> 0 then raise exception 'A updated B'; end if;
  delete from public.blood_test_values where blood_test_id = tb;
  get diagnostics n = row_count; if n <> 0 then raise exception 'A deleted B'; end if;
  failed := false;
  begin insert into public.blood_test_values (blood_test_id, analyte, value_source) values (tb, 'rbc', 'typed'); exception when others then failed := true; end;
  if not failed then raise exception 'A added a value to B''s test'; end if;
  failed := false;
  begin insert into public.blood_test_values (shelter_id, blood_test_id, analyte, value_source) values (b, tb, 'rbc', 'typed'); exception when others then failed := true; end;
  if not failed then raise exception 'A added a row under B'; end if;

  -- a blank stays null; an extraction never replaces a typed value
  insert into public.blood_test_values (blood_test_id, analyte, value_source) values (ta, 'rbc', 'extracted');
  select value into v from public.blood_test_values where blood_test_id = ta and analyte = 'rbc';
  if v is not null then raise exception 'blank became %', v; end if;
  update public.blood_test_values set value = 99, value_source = 'extracted' where blood_test_id = ta and analyte = 'wbc';
  select value into v from public.blood_test_values where blood_test_id = ta and analyte = 'wbc';
  if v <> 7 then raise exception 'extraction replaced a typed value: %', v; end if;
  reset role;

  -- the public and a login with no card see nothing
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin select count(*) into n from public.blood_test_values; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon could select'; end if;
  reset role;
  delete from public.role_permissions where role_id = role_a;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*) into n from public.blood_test_values;
  if n <> 0 then raise exception 'a login with no card read % rows', n; end if;
  reset role;

  raise exception 'HARNESS OK blood test values';
end $$;
rollback;
