-- #bdate schema half (0511). Proves the DATA SHAPE only. It sends no request.jwt.claims, so is_trusted_caller() is true and every
-- per-shelter policy stands aside: this proves NOTHING about who may read these rows. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0511_bill_date_precision_harness.sql   (passes by raising 'HARNESS OK bdate')
begin;
do $$
declare s uuid; k uuid; u uuid; n int; failed boolean; r record;
begin
  select id into s from public.shelters limit 1;
  select id into k from public.bill_kinds limit 1;
  select id into u from auth.users limit 1;
  select count(*) into n from public.general_bills where date_precision <> 'day' or bill_date is null;
  if n <> 0 then raise exception 'existing general rows not day-precise: %', n; end if;
  select count(*) into n from public.utility_bills where date_precision <> 'day' or bill_date is null;
  if n <> 0 then raise exception 'existing utility rows not day-precise: %', n; end if;

  insert into public.general_bills (shelter_id, kind_id, amount, added_by, date_precision, bill_date, bill_period) values (s, k, 1, u, 'month', null, '2024-06-01');
  insert into public.general_bills (shelter_id, kind_id, amount, added_by, date_precision, bill_date, bill_period) values (s, k, 1, u, 'year', null, '2024-01-01');
  insert into public.general_bills (shelter_id, kind_id, amount, added_by, date_precision, bill_date, bill_period) values (s, k, 1, u, 'none', null, null);
  select * into r from public.general_bills where date_precision = 'none' and added_by = u order by created_at desc limit 1;
  if r.bill_date is not null then raise exception 'none-precision row acquired a date'; end if;
  -- an old-style insert still works and is day-precise
  insert into public.general_bills (shelter_id, kind_id, amount, added_by) values (s, k, 1, u);

  failed := false;
  begin insert into public.general_bills (shelter_id, kind_id, amount, added_by, date_precision, bill_date, bill_period) values (s, k, 1, u, 'month', null, '2024-06-15'); exception when check_violation then failed := true; end;
  if not failed then raise exception 'mid-month period accepted'; end if;
  failed := false;
  begin insert into public.general_bills (shelter_id, kind_id, amount, added_by, date_precision, bill_date, bill_period) values (s, k, 1, u, 'month', '2024-06-01', '2024-06-01'); exception when check_violation then failed := true; end;
  if not failed then raise exception 'month row with a bill_date accepted'; end if;
  failed := false;
  begin insert into public.general_bills (shelter_id, kind_id, amount, added_by, date_precision, bill_date) values (s, k, 1, u, 'day', null); exception when check_violation then failed := true; end;
  if not failed then raise exception 'day row without a date accepted'; end if;
  failed := false;
  begin insert into public.general_bills (shelter_id, kind_id, amount, added_by, date_precision, bill_date, bill_period) values (s, k, 1, u, 'year', null, '2024-03-01'); exception when check_violation then failed := true; end;
  if not failed then raise exception 'year row not on 1 January accepted'; end if;
  raise exception 'HARNESS OK bdate';
end $$;
rollback;
