-- #bdsln step 4 (0530): receiving writes no money to the delivery, a card or a bill takes it, latest cost and the expense report
-- read the lines, and old rows count exactly once. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0530_bill_receiving_harness.sql   (passes by raising 'HARNESS OK bdsln4')
begin;
do $$
declare
  u uuid; a uuid; rid uuid; med uuid; d uuid; d2 uuid; old uuid; r1 uuid; r2 uuid; res jsonb; bill uuid; card uuid;
  before numeric; after numeric; n int; failed boolean; v numeric; kf uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-recv-a', 'ZZ recv A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  insert into medication (name, dose_unit, shelter_id) values ('ZZ pill', 'tablet', a) returning id into med;
  select id into kf from bill_kinds where shelter_id = a and key = 'food';

  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_recv', 'ZZ receive', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values
    (rid, 'stock.delivery', 2, a), (rid, 'reports.expenses', 1, a);

  -- an old delivery and an old single receipt, with their money where it used to be
  insert into stock_deliveries (shelter_id, amount, bill_date, kind_id) values (a, 500, current_date, kf) returning id into old;
  insert into stock_receipts (item_kind, medication_id, quantity, delivery_id, shelter_id) values ('medication', med, 1, old, a);
  insert into stock_receipts (item_kind, medication_id, quantity, cost, shelter_id, received_at) values ('medication', med, 2, 60, a, now() - interval '9 days');

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select coalesce(sum(amount), 0) into before from expense_report(current_date - 30, current_date);

  -- receiving alone, no invoice: nothing is made
  insert into stock_deliveries default values returning id into d;
  insert into stock_receipts (item_kind, medication_id, quantity, delivery_id) values ('medication', med, 10, d) returning id into r1;
  res := receive_invoice(d, null, null, '{}', false);
  if res ->> 'state' <> 'none' then raise exception 'made something from nothing %', res; end if;

  -- no Bills card: a waiting card, counted nowhere
  res := receive_invoice(d, 100, 'ZZ', jsonb_build_object(r1, 80), true);
  if res ->> 'state' <> 'waiting' then raise exception 'not waiting %', res; end if;
  card := (res ->> 'card')::uuid;
  perform record_attachment('bill_inbox', card, 'zz-recv-1', 'a.jpg');
  select coalesce(sum(amount), 0) into after from expense_report(current_date - 30, current_date);
  if after <> before then raise exception 'an unreviewed card counts % %', before, after; end if;
  if (select price from delivery_money(array[d]) where receipt_id = r1) <> 80 then raise exception 'card price not shown'; end if;
  if exists (select 1 from stock_deliveries where id = d and (amount is not null or bill_date is not null))
     or exists (select 1 from stock_receipts where id = r1 and cost is not null) then raise exception 'money on the delivery'; end if;
  if expense_waiting_count() <> 1 then raise exception 'waiting count %', expense_waiting_count(); end if;
  failed := false;
  begin perform receive_invoice(old, 500, null, '{}', false); exception when others then failed := sqlerrm = 'bill.receive_old_delivery'; end;
  if not failed then raise exception 'an old delivery was billed again'; end if;
  failed := false;
  begin perform save_bill('{"amount":1}', '[]'); exception when others then failed := sqlerrm = 'bill.save_not_allowed'; end;
  if not failed then raise exception 'a receiver saved a bill'; end if;

  -- a Bills card holder receiving: the bill at once, a second item joins it
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  insert into stock_deliveries default values returning id into d2;
  insert into stock_receipts (item_kind, medication_id, quantity, delivery_id) values ('medication', med, 4, d2) returning id into r2;
  res := receive_invoice(d2, 300, null, jsonb_build_object(r2, 200), false);
  set constraints all immediate; set constraints all deferred;
  if res ->> 'state' <> 'billed' then raise exception 'not billed %', res; end if;
  bill := (res ->> 'bill')::uuid;
  select cost_per_base_unit into v from item_latest_delivery_cost where medication_id = med;
  if v <> 50 then raise exception 'latest cost % not from the line', v; end if;
  insert into stock_receipts (item_kind, description, unit, quantity, delivery_id) values ('described', 'ZZ soap', 'bottle', 1, d2) returning id into r1;
  res := receive_invoice(d2, 300, null, jsonb_build_object(r1, 100), false);
  set constraints all immediate; set constraints all deferred;
  select count(*) into n from bill_lines where bill_id = bill;
  if res ->> 'state' <> 'billed' or n <> 2 then raise exception 'second item % %', res, n; end if;
  res := receive_invoice(d2, 300, null, jsonb_build_object(r1, 900), false);
  if res ->> 'state' <> 'over' then raise exception 'over %', res; end if;
  select coalesce(sum(amount), 0) into after from expense_report(current_date - 30, current_date);
  if after <> before + 300 then raise exception 'report % is not old % plus 300', after, before; end if;

  -- a voided bill gives no cost: the old receipt's price answers again
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.correct', 2, a);
  set local role authenticated;
  update bills set voided_at = now(), void_reason = 'ZZ' where id = bill;
  select cost_per_base_unit into v from item_latest_delivery_cost where medication_id = med;
  if v <> 30 then raise exception 'voided bill still prices %', v; end if;
  select coalesce(sum(amount), 0) into after from expense_report(current_date - 30, current_date);
  if after <> before then raise exception 'voided still counts'; end if;

  reset role;
  delete from stock_receipts where id = r2;
  raise exception 'HARNESS OK bdsln4';
end $$;
rollback;
