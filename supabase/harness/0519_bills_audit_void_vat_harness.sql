-- Proves 0519 against dev rows inside begin..rollback. Success = the final exception text.
begin;
do $$
declare k uuid; g uuid; g2 uuid; n int; ok boolean;
begin
  select id into k from bill_kinds limit 1;
  insert into general_bills (shelter_id, kind_id, amount, added_by) values ((select id from shelters limit 1), k, 107, (select id from auth.users limit 1)) returning id into g;
  insert into general_bills (shelter_id, kind_id, amount, vat_amount, added_by) values ((select id from shelters limit 1), k, 107, 7, (select id from auth.users limit 1)) returning id into g2;
  -- INSERT audited
  select count(*) into n from audit_log where table_name='general_bills' and row_id=g and op='INSERT';
  if n <> 1 then raise exception 'FAIL insert not audited'; end if;
  -- correction audited with reason in old/new
  update general_bills set amount = 120, correction_reason = 'mis-keyed' where id = g;
  select count(*) into n from audit_log where table_name='general_bills' and row_id=g and op='UPDATE'
    and old_row->>'amount'='107.00' and new_row->>'amount'='120.00' and new_row->>'correction_reason'='mis-keyed';
  if n <> 1 then raise exception 'FAIL correction not audited with reason'; end if;
  -- vat above gross refused; not tied to 7/107 otherwise
  begin update general_bills set vat_amount = 500 where id = g; raise exception 'FAIL vat>amount accepted';
  exception when check_violation then null; end;
  update general_bills set vat_amount = 3.10 where id = g;  -- odd figure accepted (part-exempt)
  -- void needs reason
  begin update general_bills set voided_at = now() where id = g; raise exception 'FAIL void w/o reason';
  exception when check_violation then null; end;
  -- self duplicate refused
  begin update general_bills set duplicate_of = id where id = g; raise exception 'FAIL self duplicate';
  exception when check_violation then null; end;
  update general_bills set voided_at = now(), void_reason = 'entered twice', duplicate_of = g2 where id = g;
  -- void again / restore refused
  begin update general_bills set void_reason = 'other' where id = g; raise exception 'FAIL re-void';
  exception when check_violation then null; end;
  begin update general_bills set voided_at = null, void_reason = null where id = g; raise exception 'FAIL restore';
  exception when check_violation then null; end;
  raise exception 'HARNESS PASS: 0519 general_bills';
end $$;
rollback;
