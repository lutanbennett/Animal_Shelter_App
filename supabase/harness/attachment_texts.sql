-- #rcsim t1 (0649): a slip's text is refused, an extraction never replaces a typed value. DEV only, rolled back.
-- Runs on a trusted connection, so it proves NOTHING about shelter scoping or about anon.
begin;
do $$
declare v_bill uuid; v_shelter uuid; v_att uuid; v_slip uuid; r record;
begin
  select a.owner_id, a.shelter_id into v_bill, v_shelter from attachments a where a.owner_type::text = 'bill' and a.purpose = 'bill' limit 1;
  if v_bill is null then raise exception 'no bill receipt on this database to test with'; end if;
  insert into attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill', v_bill, 'h0649', 'h0649.jpg', 'bill', v_shelter) returning id into v_att;
  insert into attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill', v_bill, 'h0649s', 'h0649s.jpg', 'payment_slip', v_shelter) returning id into v_slip;
  begin
    insert into attachment_texts (shelter_id, attachment_id, receipt_text) values (v_shelter, v_slip, 'x');
    raise exception 'a payment slip was accepted';
  exception when check_violation then null; end;
  insert into attachment_texts (shelter_id, attachment_id, receipt_text, phones, phones_source) values (v_shelter, v_att, 'a', '{1}', 'typed');
  update attachment_texts set receipt_text = 'b', phones = '{2}', phones_source = 'extracted' where attachment_id = v_att;
  select * into r from attachment_texts where attachment_id = v_att;
  if r.receipt_text <> 'b' then raise exception 'an extracted value did not update'; end if;
  if r.phones <> '{1}'::text[] or r.phones_source <> 'typed' then raise exception 'a typed value was replaced'; end if;
  raise notice 'attachment_texts: ok';
end $$;
rollback;
