-- NOTE (#wrtst t3): mentions shelter scoping but sets no request.jwt.claims with role=anon, so it proves nothing about anon (CLAUDE.md, Database migrations).
-- Harness for 0489 blood_test_next_due and a reading of the two unread immunisation views.
-- Sends no JWT claims, so is_trusted_caller() is true: this proves the CALCULATION only, nothing about
-- anon or shelter scoping. Ends in rollback; success is the exception message.
begin;
do $$
declare
  live int; never int; overdue int; dead_in int; nd_bad int; bt_bad int; nd_rows int; comp_rows int; comp_dead int; comp_nonmand int; msg text;
begin
  select count(*) into live from private.resident_current_state where current_status not in ('Deceased','Adopted');
  select count(*) into dead_in from public.blood_test_next_due b join private.resident_current_state s on s.resident_id=b.resident_id where s.current_status in ('Deceased','Adopted');
  select count(*), count(*) filter (where never_tested), count(*) filter (where is_overdue) into live, never, overdue from public.blood_test_next_due;
  -- sanity: next_due = last + interval; never tested => null date and overdue
  select count(*) into bt_bad from public.blood_test_next_due
   where (never_tested and (next_due_date is not null or not is_overdue))
      or (not never_tested and next_due_date <> (last_tested + (interval_months||' months')::interval)::date);
  select count(*) into nd_rows from public.immunization_next_due;
  select count(*) into nd_bad from public.immunization_next_due where interval_months is not null and next_due_date <> (last_administered + (interval_months||' months')::interval)::date;
  select count(*) into comp_rows from private.immunization_compliance;
  select count(*) into comp_dead from private.immunization_compliance c join private.resident_current_state s on s.resident_id=c.resident_id where s.current_status in ('Deceased','Adopted');
  select count(*) into comp_nonmand from private.immunization_compliance c join immunization_types t on t.id=c.immunization_type_id where not t.is_mandatory;
  msg := format('blood view rows=%s never=%s overdue=%s excluded_leak=%s | next_due rows=%s bad_dates=%s blood_bad=%s | compliance rows=%s dead_leak=%s nonmandatory=%s', live, never, overdue, dead_in, nd_rows, nd_bad, bt_bad, comp_rows, comp_dead, comp_nonmand);
  raise exception 'READING: %', msg;
end $$;
rollback;
