-- consumer: src/lib/my-tasks/recurring.ts
-- #pgown t7. The My tasks number (left menu, /home tiles) counted the reader's recurring jobs due today or overdue by
-- reading up to two years of rule dates and every outcome row in that span into the app, on every page with the menu.
-- This function counts them in the database instead, with the same rules as countMyUrgentRecurring() did through
-- loadOpenOccurrences() / openOccurrences() in src/lib/recurring-jobs/queries.ts:
--   jobs: active ones whose usual team holds the reader, or with a cover row for the reader in the last 731 days;
--   look-back: the earliest overdue_from among them, never before today - 730 (MAX_SPAN_DAYS - 1), never after today;
--   a date counts when it is a rule date (recurring_job_dates, the one evaluator), on or after the job's overdue_from,
--   has no outcome, and its team holds the reader (the cover team if the date has one, else the usual team).
-- security invoker: the caller's own row rules on recurring_jobs and its child tables (shelter scoping and cards) apply
-- exactly as they did to the rows the app read. auth.uid() is the reader; nobody can count for someone else.
-- search_path is public, not '', because recurring_job_dates() names its table unqualified and inherits it.
-- Re-runnable. To undo, drop the function.

create or replace function public.my_urgent_recurring_count(p_today date)
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  with me as (
    select (select auth.uid()) as uid
  ),
  wanted as (
    select j.id, j.overdue_from
      from public.recurring_jobs j, me
     where j.active
       and (exists (select 1 from public.recurring_job_assignees ra
                     where ra.job_id = j.id and ra.user_id = me.uid)
            or exists (select 1 from public.recurring_job_occurrence_assignees c
                        where c.job_id = j.id and c.user_id = me.uid
                          and c.occurs_on between p_today - 730 and p_today))
  ),
  bounds as (
    select greatest(p_today - 730, least(p_today, coalesce(min(w.overdue_from), p_today))) as f
      from wanted w
  ),
  dates as (
    select rd.job_id, rd.occurs_on, w.overdue_from
      from bounds
      cross join lateral public.recurring_job_dates(bounds.f, p_today) rd
      join wanted w on w.id = rd.job_id
  )
  select count(*)::integer
    from dates d, me
   where (d.occurs_on >= p_today or d.occurs_on >= d.overdue_from)
     and not exists (select 1 from public.recurring_job_occurrences o
                      where o.job_id = d.job_id and o.occurs_on = d.occurs_on and o.outcome is not null)
     and case
           when exists (select 1 from public.recurring_job_occurrence_assignees c
                         where c.job_id = d.job_id and c.occurs_on = d.occurs_on)
           then exists (select 1 from public.recurring_job_occurrence_assignees c
                         where c.job_id = d.job_id and c.occurs_on = d.occurs_on and c.user_id = me.uid)
           else exists (select 1 from public.recurring_job_assignees ra
                         where ra.job_id = d.job_id and ra.user_id = me.uid)
         end;
$$;

revoke all on function public.my_urgent_recurring_count(date) from public, anon;
grant execute on function public.my_urgent_recurring_count(date) to authenticated, service_role;
