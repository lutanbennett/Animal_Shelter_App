-- #xprpt t5 (0642): the explorer's utilities subject. Rolls back. Passes by raising 'HARNESS OK report explorer utilities'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_utilities.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; t jsonb; r jsonb; n int; failed boolean; pr uuid; ty uuid; ac uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xp-a', 'ZZ xp A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.premises (shelter_id, name) values (a, 'ZZ shed') returning id into pr;
  insert into public.bill_kinds (shelter_id, key, label, sort, vat_rule) values (a, 'zz_elec', 'ZZ Electricity', 1, 'none') returning id into ty;
  insert into public.bill_accounts (shelter_id, premises_id, kind_id, supplier, account_ref) values (a, pr, ty, 'ZZ Power', 'M1') returning id into ac;
  insert into public.meter_readings (shelter_id, account_id, period_end, units_used, added_by) values (a, ac, current_date - 3, 10, u), (a, ac, current_date - 2, 5, u);
  insert into public.meter_readings (shelter_id, account_id, period_end, opening_reading, closing_reading, added_by) values (a, ac, current_date - 1, 100, 107, u);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xp_res', 'ZZ res', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('utilities', 'readings', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%bills.all%'; end;
  if not failed then raise exception 'utilities without its card was not refused with 42501 naming it'; end if;

  -- an unrelated card does not open it
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'maintenance.job_picker', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('utilities', 'readings', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := true; end;
  if not failed then raise exception 'an unrelated card opened utilities'; end if;

  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('utilities', 'units', 'property', 'month', '[]', current_date - 30, current_date);
  select count(*) into n from public.meter_readings where account_id = ac;
  if (t ->> 'total')::numeric <> 22 or n <> 3 then raise exception 'units total % (want 22) readings % (want 3)', t ->> 'total', n; end if;
  t := public.explorer_totals('utilities', 'units', 'property', 'month', '[{"field":"utility","op":"eq","value":"ZZ Electricity"}]', current_date - 30, current_date);
  if (t ->> 'total')::numeric <> 22 then raise exception 'filtered % (want 22)', t ->> 'total'; end if;
  r := public.explorer_rows('utilities', 'readings', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 3 or jsonb_array_length(r -> 'rows') <> 3 then raise exception 'drill rows wrong: %', r; end if;

  failed := false; begin perform public.explorer_totals('utilities', 'readings', 'size', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('utilities', 'doses', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  failed := false; begin perform public.explorer_totals('utilities', 'readings', 'none', 'month', '[{"field":"cost","op":"eq","value":"x"}]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list filter field not refused'; end if;
  raise exception 'HARNESS OK report explorer utilities';
end $$;
rollback;
