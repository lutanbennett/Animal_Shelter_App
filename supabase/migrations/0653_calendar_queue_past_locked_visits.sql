-- consumer: none
-- #stkjb t1: the calendar safety net never emptied on production. Reproduced on dev 2026-12-28: enforce_deceased_lock() refused
-- (23001) the sweep's own stamp on a deceased animal's visit, so the visit stayed queued and was tried again first every time.
--   1. The lock lets an UPDATE of a visit's calendar sync columns through (not calendar_changed_at/kind, which the poll writes only
--      together with a date or status change, still refused). Body otherwise 0619's. No new rows, no deletes, no role named.
--   2. A completed visit with no event is no longer marked out of date.
--   3. The ones already queued are taken out. This is what drops the waiting count.
-- clinic_flag (generated, 0564) is in the list because NEW carries no value for it in a BEFORE trigger, so it always looked changed: that had
-- also broken 0310's cost and notes edit on a deceased animal's visit (seen on dev before this file).
-- Harmless to the release before it: the columns keep their meaning. Re-runnable.

create or replace function enforce_deceased_lock()
returns trigger
language plpgsql
as $$
declare
  v_column text := tg_argv[0];
  v_new_id uuid;
  v_old_id uuid;
  v_open_columns text[] := array[
    'bio', 'temperament_notes', 'past_story_notes', 'behaviour_notes',
    'profile_photo_drive_file_id'
  ];
  v_visit_columns text[] := array[
    'cost', 'notes',
    'calendar_event_id', 'calendar_synced_at', 'calendar_error', 'calendar_out_of_date_at',
    'calendar_etag', 'calendar_event_updated_at',
    'clinic_flag'
  ];
  v_intake_columns text[];
  v_note_columns text[];
  v_died date;
  v_visit_day date;
begin
  if deceased_lock_bypassed() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op <> 'DELETE' then
    v_new_id := (to_jsonb(new) ->> v_column)::uuid;
  end if;
  if tg_op <> 'INSERT' then
    v_old_id := (to_jsonb(old) ->> v_column)::uuid;
  end if;

  if (v_new_id is not null and resident_is_deceased(v_new_id))
    or (v_old_id is not null and resident_is_deceased(v_old_id))
  then
    if tg_table_name = 'residents' and tg_op = 'UPDATE'
      and (to_jsonb(new) - v_open_columns) = (to_jsonb(old) - v_open_columns)
    then
      return new;
    end if;

    -- 0310: a visit's own cost and notes. 0653: and the calendar sweep's own bookkeeping, which is not part of the record.
    if tg_table_name = 'clinic_visits' and tg_op = 'UPDATE'
      and (to_jsonb(new) - v_visit_columns) = (to_jsonb(old) - v_visit_columns)
    then
      return new;
    end if;

    -- 0320: notes on the other tables, and a late result's text and file. UPDATE of named columns only.
    if tg_op = 'UPDATE' then
      v_note_columns := case tg_table_name
        when 'placement_history'    then array['notes']
        when 'weight'               then array['notes']
        when 'prescriptions'        then array['notes']
        when 'procedures'           then array['notes']
        when 'immunization_records' then array['notes', 'updated_at']
        when 'blood_tests'          then array['results', 'drive_file_id']
        else null end;
      if v_note_columns is not null
        and (to_jsonb(new) - v_note_columns) = (to_jsonb(old) - v_note_columns)
      then
        return new;
      end if;
    end if;

    -- 0603: a NEW clinic visit dated on or before the day of death (same day included). Nothing else new, and never one after.
    -- 0619: and a NEW procedure on the same terms (a procedure's own date, on or before the day of death).
    if tg_op = 'INSERT' and tg_table_name in ('clinic_visits', 'procedures') then
      select (ph.start_date at time zone shelter_time_zone())::date into v_died
        from placement_history ph
        join enclosures e on e.id = ph.enclosure_id
        join zones z on z.id = e.zone_id
       where ph.resident_id = v_new_id and ph.end_date is null and z.name = 'Lifecycle' and e.name = 'Deceased'
       order by ph.start_date desc limit 1;
      -- read through to_jsonb so the one trigger body names no column that only one of the two tables has
      v_visit_day := case when tg_table_name = 'procedures' then (to_jsonb(new) ->> 'date')::date
                          else ((to_jsonb(new) ->> 'appointment_date')::timestamptz at time zone shelter_time_zone())::date end;
      if v_died is not null and v_visit_day <= v_died then
        return new;
      end if;
    end if;

    -- 0320: the one permitted INSERT on a closed record: a blood test result that arrives after the death.
    if tg_op = 'INSERT' and tg_table_name = 'blood_tests' then
      return new;
    end if;

    -- 0307: the intake date correction, and only while correct_intake_date() has raised its flag.
    if tg_op = 'UPDATE' and coalesce(current_setting('app.intake_date_correction_lock', true), '') = 'on' then
      v_intake_columns := case tg_table_name
        when 'residents'         then array['intake_date', 'age_estimated_on']
        when 'placement_history' then array['start_date']
        when 'resident_diets'    then array['start_date']
        when 'weight'            then array['date']
        else null end;
      if v_intake_columns is not null
        and (to_jsonb(new) - v_intake_columns) = (to_jsonb(old) - v_intake_columns)
      then
        return new;
      end if;
    end if;

    raise exception 'This resident is deceased — their record is read-only.'
      using errcode = 'restrict_violation';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.clinic_visits_calendar_dirty()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
     or new.appointment_date is distinct from old.appointment_date
     or new.clinic_id        is distinct from old.clinic_id
     or new.resident_id      is distinct from old.resident_id
     or new.status           is distinct from old.status
     or new.archived_at      is distinct from old.archived_at then
    -- 0653: a completed visit with no event has nothing to send (calendar-change.ts wantsEvent), so it is not queued.
    if new.status = 'completed' and new.calendar_event_id is null and new.archived_at is null then
      new.calendar_out_of_date_at := null;
    else
      new.calendar_out_of_date_at := clock_timestamp();
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.clinic_visits_calendar_dirty() from public, anon, authenticated;

update public.clinic_visits
   set calendar_out_of_date_at = null, calendar_error = null
 where calendar_out_of_date_at is not null
   and status = 'completed'
   and calendar_event_id is null
   and archived_at is null;

notify pgrst, 'reload schema';
