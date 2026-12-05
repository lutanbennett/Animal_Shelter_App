-- consumer: none
-- (write-time claim: the upcoming-health-report stream is the consumer; see docs/decisions/2026-12-05-blood-test-due-view.md)
--
-- When is each resident's next blood test due?  Computed at QUERY time, never stored, in the same shape
-- and for the same reason as immunization_next_due (0007): a corrected blood_test_interval_months
-- corrects every date.
--
-- One row per LIVE resident (Deceased and Adopted excluded, exactly as immunization_compliance does).
-- NEVER TESTED => next_due_date is null, is_overdue is TRUE. Lutan, 2026-12-05: "If an animal has never
-- been tested ... then it is classified as overdue."
--
-- security_invoker: the caller's own blood_tests / residents policies decide which rows they see, and the
-- public.resident_current_state wrapper is itself card-gated. Re-runnable.

drop view if exists public.blood_test_next_due;

create view public.blood_test_next_due
with (security_invoker = on)
as
select
  r.id as resident_id,
  r.name as resident_name,
  r.blood_test_interval_months as interval_months,
  lt.last_tested as last_tested,
  case when lt.last_tested is not null
    then (lt.last_tested + (r.blood_test_interval_months || ' months')::interval)::date
  end as next_due_date,
  (lt.last_tested is null
     or (lt.last_tested + (r.blood_test_interval_months || ' months')::interval)::date < current_date)
    as is_overdue,
  (lt.last_tested is null) as never_tested
from public.residents r
join public.resident_current_state s on s.resident_id = r.id
left join lateral (
  select max(bt.date) as last_tested
  from public.blood_tests bt
  where bt.resident_id = r.id
) lt on true
where s.current_status not in ('Deceased', 'Adopted');

comment on view public.blood_test_next_due is
  'One row per live resident: last blood test, interval, next due date. Never tested = overdue (next_due_date null, never_tested true). Computed at query time.';

revoke all on public.blood_test_next_due from anon, authenticated, service_role;
grant select on public.blood_test_next_due to authenticated, service_role;

notify pgrst, 'reload schema';
