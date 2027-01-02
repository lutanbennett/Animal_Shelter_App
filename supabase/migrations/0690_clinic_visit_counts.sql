-- consumer: src/app/clinics/page.tsx
-- #pgfx5 t4. The clinics list loaded every clinic visit ever recorded to count them per clinic (3.5-16 s on the test site).
-- This view counts them in the database instead, with the same rules as src/lib/clinics/stats.ts:
--   visit_count / resident_count: not cancelled and dated now or earlier (visitsInPeriod(visits, null, now));
--   upcoming_count / overdue_count: scheduled, dated from now on / before now (scheduleSummary);
--   last_visit: latest not-cancelled visit dated now or earlier (lastVisit).
-- Only unarchived visits with a clinic, as the page read them. security_invoker, so the caller's own row rules on
-- clinic_visits (shelter scoping and cards) apply exactly as they did to the rows the page loaded.
-- Re-runnable. To undo, drop the view.

create or replace view public.clinic_visit_counts
with (security_invoker = on)
as
select cv.clinic_id,
       count(*) filter (where cv.status <> 'cancelled' and cv.appointment_date <= now()) as visit_count,
       count(distinct cv.resident_id) filter (where cv.status <> 'cancelled' and cv.appointment_date <= now()) as resident_count,
       count(*) filter (where cv.status = 'scheduled' and cv.appointment_date >= now()) as upcoming_count,
       count(*) filter (where cv.status = 'scheduled' and cv.appointment_date < now()) as overdue_count,
       max(cv.appointment_date) filter (where cv.status <> 'cancelled' and cv.appointment_date <= now()) as last_visit
from public.clinic_visits cv
where cv.archived_at is null
  and cv.clinic_id is not null
group by cv.clinic_id;

revoke all on public.clinic_visit_counts from anon, public;
revoke insert, update, delete, truncate, references, trigger on public.clinic_visit_counts from authenticated, anon;
grant select on public.clinic_visit_counts to authenticated, service_role;
