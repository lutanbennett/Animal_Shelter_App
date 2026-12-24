-- #xprpt t5 (0631): the explorer's donations subject. Rolls back. Passes by raising 'HARNESS OK report explorer donations'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_donations.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; t jsonb; r jsonb; n int; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xd-a', 'ZZ xd A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.donations (shelter_id, received_on, donor_name, method) values (a, current_date - 3, 'ZZ donor one', 'cash'), (a, current_date - 2, 'ZZ donor two', 'promptpay'), (a, current_date - 400, 'ZZ old', 'cash');
  insert into public.donation_lines (shelter_id, donation_id, position, description, amount) select a, id, 0, 'gift', 100 from public.donations where donor_name like 'ZZ%';
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xd_res', 'ZZ res', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  -- without donation.receipt: 42501 naming it
  failed := false;
  begin perform public.explorer_totals('donations', 'gifts', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%donation.receipt%'; end;
  if not failed then raise exception 'donations without its card was not refused with 42501 naming it'; end if;

  -- grant the card, then: totals match a plain count over the same range
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'donation.receipt', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('donations', 'gifts', 'channel', 'month', '[]', current_date - 30, current_date);
  select count(*) into n from public.donations where received_on between current_date - 30 and current_date;
  if (t ->> 'total')::int <> 2 or n <> 2 then raise exception 'total % vs plain count % (want 2)', t ->> 'total', n; end if;
  r := public.explorer_rows('donations', 'gifts', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or jsonb_array_length(r -> 'rows') <> 2 then raise exception 'drill rows wrong: %', r; end if;

  -- off-list names: 22023
  failed := false; begin perform public.explorer_totals('donations', 'gifts', 'sex', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('donations', 'revenue', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  failed := false; begin perform public.explorer_totals('donations', 'gifts', 'none', 'month', '[{"field":"cost","op":"eq","value":"x"}]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list filter field not refused'; end if;
  t := public.explorer_totals('donations', 'amount', 'none', 'month', '[]', current_date - 30, current_date);
  if (t ->> 'total')::numeric <> 200 then raise exception 'amount total % (want 200)', t ->> 'total'; end if;
  raise exception 'HARNESS OK report explorer donations';
end $$;
rollback;
