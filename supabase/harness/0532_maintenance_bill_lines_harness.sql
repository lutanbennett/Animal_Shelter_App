-- 0532, in a transaction that is rolled back. Run as the Management API (no claims), so it proves NOTHING about anon or shelter scoping.
-- Proves: a job bill is counted once (old row in the job cost and nothing copied), voiding removes it, deleting the job keeps the line,
-- and a login can no longer write maintenance_bills.
begin;
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
do $$
declare
  v_shelter uuid := (select id from shelters order by created_at, id limit 1);
  v_job uuid;
  v_bill uuid := gen_random_uuid();
  v_line uuid := gen_random_uuid();
  v_user uuid := (select id from auth.users limit 1);
  r record;
begin
  select id into v_job from maintenance where shelter_id = v_shelter and not exists (select 1 from maintenance_bills b where b.maintenance_id = maintenance.id)
    and not exists (select 1 from bill_lines l where l.maintenance_id = maintenance.id) limit 1;
  if v_job is null then raise exception 'no unbilled job to use'; end if;

  insert into maintenance_bills (maintenance_id, amount, added_by) values (v_job, 100, v_user);
  insert into bills (id, shelter_id, amount) values (v_bill, v_shelter, 300);
  insert into bill_lines (id, shelter_id, bill_id, position, kind_id, amount, maintenance_id)
  values (v_line, v_shelter, v_bill, 1, (select id from bill_kinds where shelter_id = v_shelter and key = 'maintenance'), 300, v_job);

  select * into r from maintenance_job_cost where maintenance_id = v_job;
  if r.bill_count <> 2 or r.actual_cost <> 400 then raise exception '1 FAILED: cost % over % bills', r.actual_cost, r.bill_count; end if;

  update bills set voided_at = now(), void_reason = 'harness' where id = v_bill;
  select * into r from maintenance_job_cost where maintenance_id = v_job;
  if r.bill_count <> 1 or r.actual_cost <> 100 then raise exception '2 FAILED: void left %', r.actual_cost; end if;

  delete from maintenance where id = v_job;
  if not exists (select 1 from bill_lines where id = v_line and maintenance_id is null) then raise exception '3 FAILED: the line did not survive the job'; end if;

  if has_table_privilege('authenticated', 'maintenance_bills', 'insert') or has_table_privilege('authenticated', 'maintenance_bills', 'update') then
    raise exception '4 FAILED: a login can still write maintenance_bills';
  end if;
end $$;
rollback;
select 'harness ok' as result;
