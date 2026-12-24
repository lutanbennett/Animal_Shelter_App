-- consumer: scripts/lib/bills-procedures.mjs, scripts/load-bills.mjs
-- #blimp (Lutan, 2026-12-24): a procedure may be recorded for a deceased animal when its date is on or before the day of death, as 0603 did for a clinic visit.
-- Found when the bills upload skipped 5 procedures (CT scans and vision tests, dated months before the animal died) because the lock refused every new procedure on a deceased animal.
-- Supersedes the body 0603 last defined for enforce_deceased_lock(). Scope: INSERT on clinic_visits (unchanged) and on procedures (new). A procedure dated after the death,
-- every other new record type, and any UPDATE that is not a note stay refused (so a date cannot be moved past the death). Not security definer; no role is named. Re-runnable: create or replace.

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

    -- 0310: a visit's own cost and notes.
    if tg_table_name = 'clinic_visits' and tg_op = 'UPDATE'
      and (to_jsonb(new) - array['cost', 'notes']) = (to_jsonb(old) - array['cost', 'notes'])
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

notify pgrst, 'reload schema';
