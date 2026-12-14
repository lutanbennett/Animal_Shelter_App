-- 0539, in a transaction that is rolled back. Run as the Management API with an Admin's claims set only so the card
-- check at the top of expense_report passes; it proves NOTHING about anon or shelter scoping.
-- Proves (#bphfl t1): a bill with no receipt of its own shows the invoice filed on the clinic visit its line names,
-- counted once however many lines name that visit; a bill with its own receipt keeps it; a doctor's report on the visit
-- is never offered as the bill's receipt; an old clinic_visit cost row still claims no receipt.
begin;
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
do $$
declare
  v_shelter uuid := (select id from shelters order by created_at, id limit 1);
  v_admin uuid;
  v_visit uuid;
  v_kind uuid;
  v_res uuid;
  v_fall uuid := gen_random_uuid();
  v_own uuid := gen_random_uuid();
  r record;
begin
  select ur.user_id into v_admin from user_roles ur join roles ro on ro.id = ur.role_id
   where ro.is_admin and ro.shelter_id = v_shelter and ur.archived_at is null limit 1;
  if v_admin is null then raise exception 'no Admin login on the dev shelter to read the report as'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  select v.id, v.resident_id into v_visit, v_res from clinic_visits v where v.shelter_id = v_shelter
     and not exists (select 1 from attachments a where a.owner_type = 'clinic_visit' and a.owner_id = v.id) limit 1;
  if v_visit is null then raise exception 'no clinic visit without attachments to use'; end if;
  select id into v_kind from bill_kinds where shelter_id = v_shelter and key = 'vet_appointment';
  if v_kind is null then select id into v_kind from bill_kinds where shelter_id = v_shelter limit 1; end if;

  -- The visit's invoice, and a doctor's report beside it that must never stand in for a receipt.
  insert into attachments (owner_type, owner_id, drive_file_id, purpose, uploaded_at, shelter_id)
  values ('clinic_visit', v_visit, 'harness-visit-invoice', 'bill', now() - interval '1 hour', v_shelter),
         ('clinic_visit', v_visit, 'harness-doctor-report', 'report', now() - interval '2 hours', v_shelter);

  -- Bill 1: no receipt of its own, two lines naming the same visit.
  insert into bills (id, shelter_id, amount, bill_date) values (v_fall, v_shelter, 300, current_date);
  insert into bill_lines (shelter_id, bill_id, position, kind_id, amount, clinic_visit_id, resident_id)
  values (v_shelter, v_fall, 1, v_kind, 100, v_visit, v_res), (v_shelter, v_fall, 2, v_kind, 200, v_visit, v_res);

  -- Bill 2: names the same visit but carries its own receipt.
  insert into bills (id, shelter_id, amount, bill_date) values (v_own, v_shelter, 50, current_date);
  insert into bill_lines (shelter_id, bill_id, position, kind_id, amount, clinic_visit_id, resident_id)
  values (v_shelter, v_own, 1, v_kind, 50, v_visit, v_res);
  insert into attachments (owner_type, owner_id, drive_file_id, shelter_id) values ('bill', v_own, 'harness-own-receipt', v_shelter);

  for r in select * from expense_report(current_date - 1, current_date + 1) where bill_id = v_fall loop
    if r.receipt_file_id is distinct from 'harness-visit-invoice' or r.receipt_count <> 1 then
      raise exception '1 FAILED: a bill with no receipt read % (% files), not the visit invoice once', r.receipt_file_id, r.receipt_count;
    end if;
  end loop;
  if (select count(*) from expense_report(current_date - 1, current_date + 1) where bill_id = v_fall) <> 2 then
    raise exception '1 FAILED: expected the bill''s two lines';
  end if;

  select * into r from expense_report(current_date - 1, current_date + 1) where bill_id = v_own;
  if r.receipt_file_id is distinct from 'harness-own-receipt' or r.receipt_count <> 1 then
    raise exception '2 FAILED: a bill with its own receipt read % (% files)', r.receipt_file_id, r.receipt_count;
  end if;

  if exists (select 1 from expense_report(current_date - 400, current_date + 1) where receipt_file_id = 'harness-doctor-report') then
    raise exception '3 FAILED: a doctor''s report was offered as a receipt';
  end if;

  if exists (select 1 from expense_report(current_date - 400, current_date + 1)
              where source = 'clinic_visit' and (receipt_file_id is not null or receipt_count <> 0)) then
    raise exception '4 FAILED: an old clinic_visit cost row claims a receipt';
  end if;

  raise exception 'HARNESS-OK fall-through to the visit invoice once, own receipt kept, report never offered, visit cost rows claim none';
end $$;
rollback;
