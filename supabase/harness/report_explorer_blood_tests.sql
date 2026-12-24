-- #xprpt t5 (0624): the explorer's blood_tests subject. Rolls back. Passes by raising 'HARNESS OK report explorer blood tests'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_blood_tests.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; res uuid; ty uuid; t jsonb; r jsonb; n int; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xb-a', 'ZZ xb A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.residents (shelter_id, name, species, sex, intake_date, resident_code) values (a, 'ZZ x1', 'dog', 'F', current_date - 5, 'ZZXB1') returning id into res;
  select id into ty from public.blood_test_types order by name limit 1;
  insert into public.blood_tests (shelter_id, resident_id, date, blood_test_type_id) values (a, res, current_date - 3, ty), (a, res, current_date - 2, ty), (a, res, current_date - 400, ty);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xb_res', 'ZZ res', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  -- without medical.blood_tests: 42501 naming it
  failed := false;
  begin perform public.explorer_totals('blood_tests', 'tests', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%medical.blood_tests%'; end;
  if not failed then raise exception 'blood_tests without its card was not refused with 42501 naming it'; end if;

  -- grant the card, then: totals match a plain count over the same range
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.blood_tests', 1, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('blood_tests', 'tests', 'panel', 'month', '[]', current_date - 30, current_date);
  select count(*) into n from public.blood_tests where date between current_date - 30 and current_date;
  if (t ->> 'total')::int <> 2 or n <> 2 then raise exception 'total % vs plain count % (want 2)', t ->> 'total', n; end if;
  r := public.explorer_rows('blood_tests', 'tests', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or (r -> 'rows' -> 0 ->> 'link_id')::uuid <> res then raise exception 'drill rows wrong: %', r; end if;

  -- off-list names: 22023
  failed := false; begin perform public.explorer_totals('blood_tests', 'tests', 'sex', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('blood_tests', 'results', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  failed := false; begin perform public.explorer_totals('blood_tests', 'tests', 'none', 'month', '[{"field":"results","op":"eq","value":"x"}]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list filter field not refused'; end if;
  raise exception 'HARNESS OK report explorer blood tests';
end $$;
rollback;
