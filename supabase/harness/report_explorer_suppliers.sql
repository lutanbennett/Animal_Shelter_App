-- #xprpt t5 (0639): the explorer's suppliers subject. Rolls back. Passes by raising 'HARNESS OK report explorer suppliers'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_suppliers.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; t jsonb; r jsonb; n int; failed boolean; res uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xp-a', 'ZZ xp A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.suppliers (shelter_id, name) values (a, 'ZZ xp supplier') returning id into res;
  insert into public.bills (shelter_id, supplier_id, bill_date, amount) values (a, res, current_date - 3, 100), (a, res, current_date - 2, 50), (a, res, current_date - 1, 70);
  update public.bills set voided_at = now(), void_reason = 'harness' where shelter_id = a and amount = 70;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xp_res', 'ZZ res', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('suppliers', 'bills', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%bills.all%'; end;
  if not failed then raise exception 'suppliers without its card was not refused with 42501 naming it'; end if;

  -- an unrelated card does not open it
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('suppliers', 'bills', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := true; end;
  if not failed then raise exception 'an unrelated card opened suppliers'; end if;

  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('suppliers', 'bills', 'supplier', 'month', '[]', current_date - 30, current_date);
  select count(*) into n from public.bills where shelter_id = a and voided_at is null;
  if (t ->> 'total')::int <> 2 or n <> 2 then raise exception 'total % vs plain count % (want 2: the voided bill is out)', t ->> 'total', n; end if;
  t := public.explorer_totals('suppliers', 'spend', 'bill_type', 'month', '[{"field":"vat","op":"eq","value":"No VAT"}]', current_date - 30, current_date);
  if (t ->> 'total')::numeric <> 150 then raise exception 'spend % (want 150)', t ->> 'total'; end if;
  r := public.explorer_rows('suppliers', 'bills', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or jsonb_array_length(r -> 'rows') <> 2 then raise exception 'drill rows wrong: %', r; end if;

  failed := false; begin perform public.explorer_totals('suppliers', 'bills', 'sex', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('suppliers', 'doses', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  failed := false; begin perform public.explorer_totals('suppliers', 'bills', 'none', 'month', '[{"field":"cost","op":"eq","value":"x"}]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list filter field not refused'; end if;
  raise exception 'HARNESS OK report explorer suppliers';
end $$;
rollback;
