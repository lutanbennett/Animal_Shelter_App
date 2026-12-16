-- #bphfl t4 + t8 (0545). begin ... rollback; the message it raises is the result.
begin;
do $$
declare
  v_shelter uuid; v_job uuid; v_mb uuid; v_n int; v_visit_rows int;
  v_live_visit_rows int; v_admin uuid;
begin
  select id into v_shelter from shelters order by created_at limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter::text)::text, true);
  select ur.user_id into v_admin from user_roles ur join roles r on r.id = ur.role_id where r.is_admin and ur.archived_at is null and r.shelter_id = v_shelter limit 1;
  if v_admin is null then raise exception 'HARNESS: no Admin login on dev'; end if;
  select id into v_job from maintenance where shelter_id = v_shelter limit 1;
  if v_job is null then raise exception 'HARNESS: no maintenance job on dev to hang a bill on'; end if;
  insert into maintenance_bills (maintenance_id, amount, bill_date, shelter_id, added_by) values (v_job, 123, current_date, v_shelter, v_admin) returning id into v_mb;
  insert into attachments (owner_type, owner_id, drive_file_id, purpose, shelter_id) values ('maintenance_bill', v_mb, 'harness-mb-file', 'bill', v_shelter);

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  -- the void function is the one door: a caller with no claims is trusted (service), so it runs; it voids once only
  if not void_maintenance_bill(v_job, v_mb, 'harness') then raise exception 'HARNESS FAIL: void returned false'; end if;
  if void_maintenance_bill(v_job, v_mb, 'harness') then raise exception 'HARNESS FAIL: a second void reported a change'; end if;
  select count(*) into v_n from maintenance_bills where id = v_mb and voided_at is not null and void_reason = 'harness';
  if v_n <> 1 then raise exception 'HARNESS FAIL: the row is not voided'; end if;
  select count(*) into v_n from attachments where owner_type = 'maintenance_bill' and owner_id = v_mb;
  if v_n <> 1 then raise exception 'HARNESS FAIL: the voided bill lost its photo row'; end if;
  select count(*) into v_n from expense_report(current_date - 1, current_date + 1) where source = 'maintenance_bill' and row_id = v_mb;
  if v_n <> 0 then raise exception 'HARNESS FAIL: expense_report still counts the voided job bill'; end if;
  select count(*) into v_n from maintenance_job_cost where maintenance_id = v_job and bills_total = 123;
  raise notice 'job cost rows still carrying the voided 123: %', v_n;

  select count(*) into v_visit_rows from attachments where owner_type = 'clinic_visit' and purpose = 'bill'
     and exists (select 1 from bill_lines bl join bills bb on bb.id = bl.bill_id where bl.clinic_visit_id = attachments.owner_id and bb.voided_at is null);
  if v_visit_rows <> 0 then raise exception 'HARNESS FAIL: % visit-owned bill rows still sit on a visit a live bill names', v_visit_rows; end if;
  raise exception 'HARNESS PASS: maintenance bill voided once, kept its photo row, left expense_report; no visit-owned bill copy remains where a live bill names the visit';
end $$;
rollback;
