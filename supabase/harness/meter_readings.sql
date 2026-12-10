-- Harness for 0516: constraints and the bill/account trigger. Ends by raising its result; rolls back.
begin;
do $$
declare s uuid; a1 uuid; a2 uuid; b uuid; k uuid; ok boolean; u uuid;
begin
  select id into u from auth.users limit 1; select id into s from shelters limit 1; perform set_config('request.headers', json_build_object('x-shelter-id', s)::text, true);
  select id into k from bill_kinds limit 1;
  insert into bill_accounts (shelter_id, supplier, account_ref) values (s, 'H1', 'm1') returning id into a1;
  insert into bill_accounts (shelter_id, supplier, account_ref) values (s, 'H2', 'm2') returning id into a2;
  insert into utility_bills (shelter_id, kind_id, account_id, covers_month, amount, added_by) values (s, k, a1, '2026-11-01', 10, u) returning id into b;
  insert into meter_readings (shelter_id, account_id, utility_bill_id, period_start, period_end, opening_reading, closing_reading, units_used, added_by)
    values (s, a1, b, '2026-10-01', '2026-11-01', 1954, 2036, 82, u);
  insert into meter_readings (shelter_id, account_id, period_end, units_used, added_by) values (s, a1, '2026-12-01', 8, u);
  -- duplicate period
  begin insert into meter_readings (shelter_id, account_id, period_end, units_used, added_by) values (s, a1, '2026-12-01', 9, u); raise exception 'dup allowed';
  exception when unique_violation then null; end;
  -- no value
  begin insert into meter_readings (shelter_id, account_id, period_end, added_by) values (s, a1, '2027-01-01', u); raise exception 'empty allowed';
  exception when check_violation then null; end;
  -- period order
  begin insert into meter_readings (shelter_id, account_id, period_start, period_end, units_used, added_by) values (s, a1, '2027-02-02', '2027-02-01', 1, u); raise exception 'order allowed';
  exception when check_violation then null; end;
  -- negative
  begin insert into meter_readings (shelter_id, account_id, period_end, closing_reading, added_by) values (s, a1, '2027-03-01', -1, u); raise exception 'neg allowed';
  exception when check_violation then null; end;
  -- bill of another account
  begin insert into meter_readings (shelter_id, account_id, utility_bill_id, period_end, units_used, added_by) values (s, a2, b, '2027-04-01', 1, u); raise exception 'mismatch allowed';
  exception when raise_exception then if sqlerrm not like 'This reading is for a different account%' then raise; end if; end;
  -- bill delete keeps the reading
  delete from utility_bills where id = b;
  if not exists (select 1 from meter_readings where account_id = a1 and utility_bill_id is null and period_end = '2026-11-01') then raise exception 'reading lost'; end if;
  raise exception 'ALL PASSED (rolled back)';
end $$;
rollback;
