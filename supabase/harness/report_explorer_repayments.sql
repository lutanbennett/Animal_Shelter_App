-- #xprpt t5 (0644): the explorer's repayments subject. Rolls back. Passes by raising 'HARNESS OK report explorer repayments'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_repayments.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; t jsonb; r jsonb; n int; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xp-a', 'ZZ xp A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.bill_remittances (shelter_id, paid_to_user_id, paid_on, amount) values (a, u, current_date - 3, 100), (a, u, current_date - 2, 50), (a, u, current_date - 1, 25);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xp_res', 'ZZ res', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('repayments', 'repayments', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%bills.reimburse%'; end;
  if not failed then raise exception 'repayments without its card was not refused with 42501 naming it'; end if;

  -- an unrelated card does not open it
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'maintenance.job_picker', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('repayments', 'repayments', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := true; end;
  if not failed then raise exception 'an unrelated card opened repayments'; end if;

  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.reimburse', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('repayments', 'repaid', 'payee_type', 'month', '[]', current_date - 30, current_date);
  select count(*) into n from public.bill_remittances where shelter_id = a;
  if (t ->> 'total')::numeric <> 175 or n <> 3 then raise exception 'repaid total % (want 175) remittances % (want 3)', t ->> 'total', n; end if;
  t := public.explorer_totals('repayments', 'repaid', 'payee_type', 'month', '[{"field":"bills_covered","op":"eq","value":"No bills"}]', current_date - 30, current_date);
  if (t ->> 'total')::numeric <> 175 then raise exception 'filtered % (want 175)', t ->> 'total'; end if;
  r := public.explorer_rows('repayments', 'repayments', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 3 or jsonb_array_length(r -> 'rows') <> 3 then raise exception 'drill rows wrong: %', r; end if;

  failed := false; begin perform public.explorer_totals('repayments', 'repayments', 'size', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('repayments', 'doses', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  failed := false; begin perform public.explorer_totals('repayments', 'repayments', 'none', 'month', '[{"field":"cost","op":"eq","value":"x"}]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list filter field not refused'; end if;
  raise exception 'HARNESS OK report explorer repayments';
end $$;
rollback;
