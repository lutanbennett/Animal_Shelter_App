-- consumer: src/lib/db-refusal.ts, src/lib/i18n/dictionaries/en.ts
-- #dclck t3. The deceased lock is replaced by one date rule (Lutan, 2027-01-01): everything may be added, changed and removed as
-- for a living animal, but no dated entry may fall after the day of death (the shelter's time zone, shelter_date()). Bills are
-- exempt: a visit's cost and notes and a file on a visit carry no checked date. Who may do each is still decided by the cards.
--
--   1. enforce_deceased_lock(): checks only the dates being written (a new row, a re-pointed row, or a changed date).
--      A placement is the exception: nothing new may be added after a death, because it would replace the death as the current place
--      (the way back is Undo death).
--   2. enforce_deceased_lock_attachment(): only an animal's own photo or video has a date of its own (date_taken).
--   3. blood_test_values_guard() and set_resident_microchip(): their refusals go (the microchip date is checked by 1).
--   4. Recording a death (or recording it again with an earlier date, after Undo death) is refused while entries are dated after it,
--      and names them.
-- Applied before the app that words the new keys, that app shows its generic message; nothing else changes. Re-runnable.
-- Undo: restore the functions from 0653, 0682, 0657 and 0264 and drop placement_history_death_entries.

create or replace function enforce_deceased_lock()
returns trigger
language plpgsql
as $$
declare
  v_column text := tg_argv[0];
  v_resident uuid;
  v_new jsonb;
  v_old jsonb;
  v_all boolean;
  v_died date;
  v_field text;
  v_day date;
  v_fields text[];
begin
  if deceased_lock_bypassed() or tg_op = 'DELETE' then
    -- Removing is as for a living animal. The one row that may not go is the death itself while the animal still exists.
    if tg_op = 'DELETE' then
      if not deceased_lock_bypassed() and tg_table_name = 'placement_history' then
        if (to_jsonb(old) ->> 'end_date') is null and (to_jsonb(old) ->> 'placement_type') = 'Deceased'
           and exists (select 1 from residents r where r.id = (to_jsonb(old) ->> 'resident_id')::uuid) then
          raise exception 'deceased.no_new_placement' using errcode = 'restrict_violation';
        end if;
      end if;
      return old;
    end if;
    return new;
  end if;

  v_new := to_jsonb(new);
  if tg_op = 'UPDATE' then v_old := to_jsonb(old); end if;
  v_resident := (v_new ->> v_column)::uuid;
  if v_resident is null then return new; end if;

  select shelter_date(ph.start_date) into v_died
    from placement_history ph
    join enclosures e on e.id = ph.enclosure_id
    join zones z on z.id = e.zone_id
   where ph.resident_id = v_resident and ph.end_date is null and z.name = 'Lifecycle' and e.name = 'Deceased'
   order by ph.start_date desc limit 1;
  if v_died is null then return new; end if;

  -- A new row, or one moved to this animal, has every date checked; otherwise only the dates that changed.
  v_all := tg_op = 'INSERT' or (v_old ->> v_column) is distinct from (v_new ->> v_column);

  if tg_table_name = 'placement_history' then
    if v_all then
      if shelter_date((v_new ->> 'start_date')::timestamptz) > v_died then
        raise exception 'deceased.dated_after_death' using errcode = 'restrict_violation',
          detail = json_build_object('died', v_died, 'date', shelter_date((v_new ->> 'start_date')::timestamptz))::text;
      end if;
      raise exception 'deceased.no_new_placement' using errcode = 'restrict_violation';
    end if;
    -- close_prior_placement() ends the death row to make room for a new placement: that is the move itself.
    if v_old ->> 'placement_type' = 'Deceased' and v_old ->> 'end_date' is null and v_new ->> 'end_date' is not null then
      v_day := shelter_date((v_new ->> 'end_date')::timestamptz);
      if v_day > v_died then
        raise exception 'deceased.dated_after_death' using errcode = 'restrict_violation',
          detail = json_build_object('died', v_died, 'date', v_day)::text;
      end if;
      raise exception 'deceased.no_new_placement' using errcode = 'restrict_violation';
    end if;
    v_fields := array['start_date'];
  elsif tg_table_name = 'clinic_visits' then
    -- A cancelled booking is not an event; bringing one back is.
    if v_new ->> 'status' = 'cancelled' then return new; end if;
    v_fields := array['appointment_date'];
    v_all := v_all or (v_old ->> 'status') = 'cancelled';
  else
    v_fields := case tg_table_name
      when 'residents'            then array['intake_date', 'microchip_implanted_on']
      when 'prescriptions'        then array['start_date', 'end_date']
      when 'resident_diets'       then array['start_date', 'end_date']
      when 'immunization_records' then array['date_administered']
      else array['date'] end;
  end if;

  foreach v_field in array v_fields loop
    if not v_all and (v_new ->> v_field) is not distinct from (v_old ->> v_field) then continue; end if;
    if v_new ->> v_field is null then continue; end if;
    v_day := case when v_field in ('appointment_date', 'start_date') and tg_table_name in ('clinic_visits', 'placement_history')
                  then shelter_date((v_new ->> v_field)::timestamptz)
                  else (v_new ->> v_field)::date end;
    if v_day > v_died then
      raise exception 'deceased.dated_after_death' using errcode = 'restrict_violation',
        detail = json_build_object('died', v_died, 'date', v_day)::text;
    end if;
  end loop;
  return new;
end;
$$;

create or replace function enforce_deceased_lock_attachment()
returns trigger
language plpgsql
as $$
declare
  v_died date;
begin
  if tg_op = 'DELETE' then return old; end if;
  if deceased_lock_bypassed() then return new; end if;
  -- A report, procedure or bill file is dated by what it hangs on, which has its own check. A photo or video has its own day.
  if new.owner_type <> 'resident' or new.date_taken is null then return new; end if;
  if tg_op = 'UPDATE' and old.owner_type = new.owner_type and old.owner_id = new.owner_id
     and old.date_taken is not distinct from new.date_taken then
    return new;
  end if;
  select shelter_date(ph.start_date) into v_died
    from placement_history ph
    join enclosures e on e.id = ph.enclosure_id
    join zones z on z.id = e.zone_id
   where ph.resident_id = new.owner_id and ph.end_date is null and z.name = 'Lifecycle' and e.name = 'Deceased'
   order by ph.start_date desc limit 1;
  if v_died is not null and new.date_taken > v_died then
    raise exception 'deceased.dated_after_death' using errcode = 'restrict_violation',
      detail = json_build_object('died', v_died, 'date', new.date_taken)::text;
  end if;
  return new;
end;
$$;

create or replace function public.placement_history_death_entries()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_died date := shelter_date(new.start_date);
  v_today date := shelter_today();
  v_entries text;
begin
  if new.placement_type <> 'Deceased' then return new; end if;
  -- Bookings are cancelled and current prescriptions ended by handle_deceased_placement(); a plan dated after today is not an event.
  select string_agg(kind || ':' || day, ',' order by day, kind) into v_entries from (
    select 'visit' as kind, shelter_date(appointment_date) as day from clinic_visits
      where resident_id = new.resident_id and archived_at is null and status = 'completed'
    union all select 'weight', date from weight where resident_id = new.resident_id and archived_at is null
    union all select 'procedure', date from procedures where resident_id = new.resident_id
    union all select 'blood_test', date from blood_tests where resident_id = new.resident_id
    union all select 'immunization', date_administered from immunization_records where resident_id = new.resident_id and archived_at is null
    union all select 'prescription', start_date from prescriptions where resident_id = new.resident_id and archived_at is null and start_date <= v_today
    union all select 'diet', start_date from resident_diets where resident_id = new.resident_id and start_date <= v_today
    union all select 'microchip', microchip_implanted_on from residents where id = new.resident_id and microchip_implanted_on is not null
    union all select 'photo', date_taken from attachments where owner_type = 'resident' and owner_id = new.resident_id and date_taken is not null
  ) x where day > v_died;
  if v_entries is not null then
    raise exception 'deceased.entries_after_death' using errcode = 'restrict_violation',
      detail = json_build_object('died', v_died, 'entries', v_entries)::text;
  end if;
  return new;
end;
$$;
revoke execute on function public.placement_history_death_entries() from public, anon, authenticated;
drop trigger if exists placement_history_death_entries on public.placement_history;
create trigger placement_history_death_entries before insert on public.placement_history
  for each row execute function public.placement_history_death_entries();

create or replace function public.blood_test_values_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'INSERT' or new.blood_test_id is distinct from old.blood_test_id or new.shelter_id is distinct from old.shelter_id then
    if not exists (select 1 from public.blood_tests b where b.id = new.blood_test_id and b.shelter_id = new.shelter_id) then
      raise exception 'blood_test_value_wrong_shelter' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.value_source = 'typed' and new.value_source = 'extracted' then
    return old;
  end if;
  return new;
end $$;

create or replace function public.set_resident_microchip(p_resident_id uuid, p_number text, p_implanted_on date default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not (select has_permission('resident.microchip')) then
    raise exception 'Not authorized to set a microchip.'
      using errcode = 'insufficient_privilege';
  end if;

  if not exists (select 1 from residents where id = p_resident_id) then
    raise exception 'Resident not found.' using errcode = 'no_data_found';
  end if;

  update residents
     set microchip_number = p_number,
         microchip_implanted_on = p_implanted_on
   where id = p_resident_id;
end;
$function$;

notify pgrst, 'reload schema';
