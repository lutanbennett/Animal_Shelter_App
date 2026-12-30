-- consumer: src/app/management/recurring-jobs/actions.ts
-- #rjerl t1: record_recurring_job() accepts 'done' on a date that has not arrived yet (asked for by Lutan in pgchk-t9).
-- Body is 0353's, less the recurring_job.done_before_its_day raise. WHO may record is unchanged. Skipping ahead was already
-- allowed; done now matches it. The date still has to be one the rule falls on. Re-runnable.
-- undo: re-apply record_recurring_job from 0353 in a new file.

create or replace function public.record_recurring_job(p_job_id uuid, p_occurs_on date, p_outcome text, p_note text DEFAULT NULL::text)
 RETURNS recurring_job_occurrences
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_any boolean := coalesce((select has_permission('recurring.do_any')), false);
  v_job recurring_jobs;
  v_row recurring_job_occurrences;
  v_note text := nullif(btrim(p_note), '');
begin
  -- 0178: recurring.do_own records your own dates, recurring.do_any anyone's. Was the enum, which let every
  -- doctor in and let a role borrowing management record any job whatever its cells.
  if not (v_any or coalesce((select has_permission('recurring.do_own')), false)) then
    raise exception 'recurring_job.record_not_allowed' using errcode = 'P0001';
  end if;
  if p_outcome is not null and p_outcome not in ('done', 'skipped') then
    raise exception 'recurring_job.outcome_invalid' using errcode = 'P0001';
  end if;
  select * into v_job from recurring_jobs where id = p_job_id;
  if not found then
    raise exception 'recurring_job.not_found' using errcode = 'P0001';
  end if;

  -- The date's effective assignees: its cover team if it has one, else the
  -- job's usual ones. recurring.do_any may record any job.
  if not v_any then
    if exists (select 1 from recurring_job_occurrence_assignees
                where job_id = p_job_id and occurs_on = p_occurs_on) then
      if not exists (select 1 from recurring_job_occurrence_assignees
                      where job_id = p_job_id and occurs_on = p_occurs_on and user_id = auth.uid()) then
        raise exception 'recurring_job.date_handed_over' using errcode = 'P0001';
      end if;
    elsif not exists (select 1 from recurring_job_assignees
                       where job_id = p_job_id and user_id = auth.uid()) then
      raise exception 'recurring_job.not_assigned' using errcode = 'P0001';
    end if;
  end if;

  -- Clearing: undo a mistaken done / skipped. A row left saying nothing goes.
  if p_outcome is null then
    delete from recurring_job_occurrences
     where job_id = p_job_id and occurs_on = p_occurs_on and reassigned_at is null;
    update recurring_job_occurrences
       set outcome = null, done_by = null, done_at = null, note = null
     where job_id = p_job_id and occurs_on = p_occurs_on
    returning * into v_row;
    return v_row;
  end if;

  if not recurrence_occurs_on(p_occurs_on, v_job.repeat, v_job.every, v_job.weekdays, v_job.month_day,
                              v_job.week_of_month, v_job.starts_on, v_job.ends_on) then
    raise exception 'recurring_job.not_on_that_date' using errcode = 'P0001',
      detail = json_build_object('date', to_char(p_occurs_on, 'FMDD Mon YYYY'))::text;
  end if;

  insert into recurring_job_occurrences (job_id, occurs_on, outcome, done_by, done_at, note)
  values (p_job_id, p_occurs_on, p_outcome, auth.uid(), now(), v_note)
  on conflict (job_id, occurs_on) do update
    set outcome = excluded.outcome, done_by = excluded.done_by,
        done_at = excluded.done_at, note = excluded.note
  returning * into v_row;
  return v_row;
end;
$function$;

comment on function public.record_recurring_job(uuid, date, text, text) is
  'Marks one date of a recurring job done or skipped (null clears it), stamping the caller and now() (0095). recurring.do_own for the date''s effective assignees (cover team, else the usual team), recurring.do_any for anyone. Refuses a date the rule does not fall on; a date ahead may be done early or skipped (#rjerl).';
