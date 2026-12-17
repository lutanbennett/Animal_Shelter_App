-- #bdpst t10 (0554). begin ... rollback; the message it raises is the result.
-- Run as the Management API, with a login's claims set so has_permission() is really asked. It proves the functions.
-- It proves NOTHING about anon or about shelter scoping by row policy.
begin;
do $$
declare
  v_shelter uuid; v_admin uuid; v_other uuid; v_role uuid; v_dep_kind uuid; v_kind uuid; v_bill uuid; v_close uuid;
  v_total0 numeric; v_total1 numeric; v_dep0 numeric; v_dep1 numeric; v_oth0 numeric; v_oth1 numeric; v_n int;
  v_lines jsonb; v_payload jsonb;
begin
  select id into v_shelter from shelters order by created_at, id limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter::text)::text, true);
  select ur.user_id into v_admin from user_roles ur join roles r on r.id = ur.role_id
   where r.is_admin and ur.archived_at is null and r.shelter_id = v_shelter limit 1;
  select u.id into v_other from auth.users u where u.id <> v_admin and not exists (select 1 from user_roles x where x.user_id = u.id) limit 1;
  select id into v_dep_kind from bill_kinds where shelter_id = v_shelter and key = 'deposit';
  select id into v_kind from bill_kinds where shelter_id = v_shelter and key = 'other';
  if v_admin is null or v_kind is null or v_other is null then raise exception 'HARNESS: dev lacks an Admin, a spare login or the Other kind'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  v_lines := jsonb_build_array(jsonb_build_object('kind_id', v_dep_kind, 'amount', 500));
  v_payload := jsonb_build_object('amount', 500, 'bill_date', current_date - 40, 'no_name_on_receipt', true);
  v_bill := save_bill(v_payload, v_lines);
  select coalesce(sum(amount), 0), coalesce(sum(amount) filter (where kind_id = v_dep_kind), 0), coalesce(sum(amount) filter (where kind_id = v_kind), 0)
    into v_total0, v_dep0, v_oth0 from expense_report(current_date - 1, current_date + 1);

  -- Without the card: refused.
  perform set_config('request.jwt.claims', json_build_object('sub', v_other::text, 'role', 'authenticated')::text, true);
  begin
    perform close_deposit(v_bill, v_kind, 'h', 500);
    raise exception 'HARNESS FAIL: a login without the card closed a deposit';
  exception when insufficient_privilege then null; end;

  insert into roles (key, name, shelter_id, kind) values ('harness_close', 'harness close', v_shelter, 'custom') returning id into v_role;
  insert into role_cards (role_id, card) values (v_role, 'close_deposits');
  insert into user_roles (user_id, role_id, shelter_id, is_main) values (v_other, v_role, v_shelter, true);
  if not has_permission('bills.deposit_close') or has_permission('bills.all') or has_permission('bills.correct') or has_permission('bills.reimburse') then
    raise exception 'HARNESS FAIL: the card does not grant what it should'; end if;
  begin
    perform save_bill(v_payload, v_lines);
    raise exception 'HARNESS FAIL: the card alone could enter a bill';
  exception when insufficient_privilege then null; end;
  begin
    perform close_deposit(v_bill, v_kind, '  ', 500);
    raise exception 'HARNESS FAIL: no reason was accepted';
  exception when raise_exception then if sqlerrm <> 'deposit.reason_needed' then raise; end if; end;
  begin
    perform close_deposit(v_bill, v_kind, 'h', 400);
    raise exception 'HARNESS FAIL: a stale balance was accepted';
  exception when raise_exception then if sqlerrm <> 'deposit.balance_changed' then raise; end if; end;
  begin
    perform close_deposit(v_bill, v_dep_kind, 'h', 500);
    raise exception 'HARNESS FAIL: closed onto Deposit';
  exception when raise_exception then if sqlerrm <> 'deposit.kind_needed' then raise; end if; end;
  select count(*) into v_n from deposit_close_kinds() where id = v_kind;
  if v_n <> 1 then raise exception 'HARNESS FAIL: Other is not offered'; end if;
  v_close := close_deposit(v_bill, v_kind, 'kept by the hospital', 500);
  set constraints all immediate;
  select count(*) into v_n from open_deposits() where bill_id = v_bill;
  if v_n <> 0 then raise exception 'HARNESS FAIL: still open after closing'; end if;
  select count(*) into v_n from closing_entry_ids() x where x = v_close;
  if v_n <> 1 then raise exception 'HARNESS FAIL: not listed as a closing entry'; end if;
  begin
    perform close_deposit(v_bill, v_kind, 'h', 500);
    raise exception 'HARNESS FAIL: closed twice';
  exception when raise_exception then if sqlerrm <> 'deposit.not_open' then raise; end if; end;
  select coalesce(sum(amount), 0), coalesce(sum(amount) filter (where kind_id = v_dep_kind), 0), coalesce(sum(amount) filter (where kind_id = v_kind), 0)
    into v_total1, v_dep1, v_oth1 from expense_report(current_date - 1, current_date + 1);
  if v_total1 <> v_total0 or v_dep1 <> v_dep0 - 500 or v_oth1 <> v_oth0 + 500 then
    raise exception 'HARNESS FAIL: total % to %, Deposit % to %, Other % to %', v_total0, v_total1, v_dep0, v_dep1, v_oth0, v_oth1; end if;

  -- Voiding the closing entry reopens the deposit.
  update bills set voided_at = now(), void_reason = 'h' where id = v_close;
  select count(*) into v_n from open_deposits() where bill_id = v_bill and balance = 500;
  if v_n <> 1 then raise exception 'HARNESS FAIL: voiding did not reopen it'; end if;

  raise exception 'HARNESS PASS: refused without the card; the card alone closes and enters no bill; total unmoved (% then %), Deposit -500, Other +500; void reopens', v_total0, v_total1;
end $$;
rollback;
