-- #xprpt t5 (0628): the explorer's deliveries subject. Rolls back. Passes by raising 'HARNESS OK report explorer deliveries'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_deliveries.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; med uuid; t jsonb; r jsonb; n int; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xd-a', 'ZZ xd A');
  reset role;
  delete from public.user_roles where user_id = u;
  select id into med from public.medication order by name limit 1;
  insert into public.stock_receipts (shelter_id, item_kind, medication_id, quantity, received_at) values
    (a, 'medication', med, 5, now() - interval '3 days'), (a, 'medication', med, 5, now() - interval '2 days'), (a, 'medication', med, 5, now() - interval '400 days');
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xd_res', 'ZZ res', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  -- without stock.delivery: 42501 naming it
  failed := false;
  begin perform public.explorer_totals('deliveries', 'receipts', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%stock.delivery%'; end;
  if not failed then raise exception 'stock_receipts without its card was not refused with 42501 naming it'; end if;

  -- grant the card, then: totals match a plain count over the same range
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'stock.delivery', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('deliveries', 'receipts', 'supplier', 'month', '[]', current_date - 30, current_date);
  select count(*) into n from public.stock_receipts where received_at between current_date - 30 and current_date;
  if (t ->> 'total')::int <> 2 or n <> 2 then raise exception 'total % vs plain count % (want 2)', t ->> 'total', n; end if;
  r := public.explorer_rows('deliveries', 'receipts', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or jsonb_array_length(r -> 'rows') <> 2 then raise exception 'drill rows wrong: %', r; end if;

  -- off-list names: 22023
  failed := false; begin perform public.explorer_totals('deliveries', 'receipts', 'sex', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('deliveries', 'cost', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  failed := false; begin perform public.explorer_totals('deliveries', 'receipts', 'none', 'month', '[{"field":"cost","op":"eq","value":"x"}]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list filter field not refused'; end if;
  raise exception 'HARNESS OK report explorer deliveries';
end $$;
rollback;
