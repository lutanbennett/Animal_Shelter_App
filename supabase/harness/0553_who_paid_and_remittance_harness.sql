-- #stexp t2 (0553). begin ... rollback; the message it raises is the result.
-- Run as the Management API (owner of the tables), with a login's claims set so has_permission() is really asked. It proves the
-- functions and triggers. It proves NOTHING about anon or about shelter scoping by row policy.
begin;
do $$
declare
  v_shelter uuid; v_admin uuid; v_other uuid; v_role uuid; v_kind uuid; v_bill uuid; v_bill2 uuid; v_remit uuid;
  v_before numeric; v_after numeric; v_n int; v_payload jsonb; v_lines jsonb;
begin
  select id into v_shelter from shelters order by created_at, id limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter::text)::text, true);
  select ur.user_id into v_admin from user_roles ur join roles r on r.id = ur.role_id
   where r.is_admin and ur.archived_at is null and r.shelter_id = v_shelter limit 1;
  select u.id into v_other from auth.users u where u.id <> v_admin and not exists (select 1 from user_roles x where x.user_id = u.id) limit 1;
  select id into v_kind from bill_kinds where shelter_id = v_shelter and key = 'other';
  if v_admin is null or v_kind is null or v_other is null then raise exception 'HARNESS: dev lacks an Admin, a spare login or the Other kind'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);

  v_lines := jsonb_build_array(jsonb_build_object('kind_id', v_kind, 'amount', 100));
  v_payload := jsonb_build_object('amount', 100, 'bill_date', current_date, 'no_name_on_receipt', true, 'paid_by_user_id', v_admin);
  v_bill := save_bill(v_payload, v_lines);
  v_bill2 := save_bill(v_payload, v_lines);
  select coalesce(sum(amount), 0) into v_before from expense_report(current_date, current_date);

  select count(*) into v_n from bills_owed() where bill_id in (v_bill, v_bill2);
  if v_n <> 2 then raise exception 'HARNESS FAIL: % of 2 bills listed as owed', v_n; end if;

  -- A save that sends no payer key leaves the payer alone.
  perform save_bill((v_payload - 'paid_by_user_id') || jsonb_build_object('id', v_bill2, 'correction_reason', 'h'), v_lines);
  select count(*) into v_n from bills where id = v_bill2 and paid_by_user_id = v_admin;
  if v_n <> 1 then raise exception 'HARNESS FAIL: a save without the payer keys cleared the payer'; end if;

  -- A login holding only the Repay people card: it sees what is owed, repays, attaches the slip, and cannot enter bills.
  insert into roles (key, name, shelter_id, kind) values ('harness_repay', 'harness repay', v_shelter, 'custom') returning id into v_role;
  insert into role_cards (role_id, card) values (v_role, 'repay_people');
  insert into user_roles (user_id, role_id, shelter_id, is_main) values (v_other, v_role, v_shelter, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_other::text, 'role', 'authenticated')::text, true);
  if has_permission('bills.all') or not has_permission('bills.reimburse') then raise exception 'HARNESS FAIL: the card does not grant exactly reimburse'; end if;
  begin
    perform save_bill(v_payload, v_lines);
    raise exception 'HARNESS FAIL: the card alone could enter a bill';
  exception when insufficient_privilege then null; end;
  begin
    perform remit_bills(array[v_bill], v_admin, null, current_date, null, 99);
    raise exception 'HARNESS FAIL: a stale expected total was accepted';
  exception when raise_exception then if sqlerrm <> 'remittance.total_changed' then raise; end if; end;
  v_remit := remit_bills(array[v_bill], v_admin, null, current_date, 'harness', 100);
  perform record_attachment('bill_remittance', v_remit, 'harness-slip', p_purpose => 'payment_slip');
  begin
    perform record_attachment('bill_remittance', v_remit, 'harness-receipt', p_purpose => 'bill');
    raise exception 'HARNESS FAIL: a remittance took a document that is not a slip';
  exception when raise_exception then if sqlerrm <> 'attachment.purpose_invalid' then raise; end if; end;
  select slip_count into v_n from bill_remittance_list() where id = v_remit;
  if v_n <> 1 then raise exception 'HARNESS FAIL: slip count %', v_n; end if;
  select count(*) into v_n from bills_owed() where bill_id in (v_bill, v_bill2);
  if v_n <> 1 then raise exception 'HARNESS FAIL: the repaid bill is still owed'; end if;
  begin
    perform remit_bills(array[v_bill], v_admin);
    raise exception 'HARNESS FAIL: a bill was repaid twice';
  exception when raise_exception then if sqlerrm <> 'remittance.bill_already_repaid' then raise; end if; end;

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  select coalesce(sum(amount), 0) into v_after from expense_report(current_date, current_date);
  if v_after <> v_before then raise exception 'HARNESS FAIL: a remittance moved expense_report from % to %', v_before, v_after; end if;

  -- A repaid bill: total, payer and void are all refused. A note is not.
  begin
    perform save_bill(v_payload || jsonb_build_object('id', v_bill, 'correction_reason', 'h', 'amount', 120),
                      jsonb_build_array(jsonb_build_object('kind_id', v_kind, 'amount', 120)));
    raise exception 'HARNESS FAIL: the total of a repaid bill changed';
  exception when raise_exception then if sqlerrm <> 'bill.repaid' then raise; end if; end;
  begin
    perform save_bill(v_payload || jsonb_build_object('id', v_bill, 'correction_reason', 'h', 'paid_by_user_id', null), v_lines);
    raise exception 'HARNESS FAIL: the payer of a repaid bill changed';
  exception when raise_exception then if sqlerrm <> 'bill.repaid' then raise; end if; end;
  begin
    update bills set voided_at = now(), void_reason = 'h' where id = v_bill;
    raise exception 'HARNESS FAIL: a repaid bill was voided';
  exception when raise_exception then if sqlerrm <> 'bill.repaid' then raise; end if; end;
  perform save_bill(v_payload || jsonb_build_object('id', v_bill, 'correction_reason', 'h', 'note', 'still editable'), v_lines);

  if not undo_bill_remittance(v_remit, 'harness') then raise exception 'HARNESS FAIL: undo returned false'; end if;
  perform save_bill(v_payload || jsonb_build_object('id', v_bill, 'correction_reason', 'h', 'amount', 120),
                    jsonb_build_array(jsonb_build_object('kind_id', v_kind, 'amount', 120)));
  select coalesce(sum(amount), 0) into v_after from expense_report(current_date, current_date);
  if v_after <> v_before + 20 then raise exception 'HARNESS FAIL: after undo and edit, expense_report % (before %)', v_after, v_before; end if;
  select count(*) into v_n from bill_payees() where payee_kind = 'user' and payee_id = v_admin;
  if v_n <> 1 then raise exception 'HARNESS FAIL: the staff payee is listed % times', v_n; end if;

  raise exception 'HARNESS PASS: card alone repays and attaches a slip but enters no bill; expense_report unmoved by a remittance; repaid bill refuses total, payer and void; undo lets the edit through';
end $$;
rollback;
