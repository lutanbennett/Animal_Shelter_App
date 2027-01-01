-- #dclck t3 rollback harness for 0686. Dev only; ends in a raise so nothing is kept. Proves the triggers, not shelter scoping or cards.
begin;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $$
declare
  v_shelter uuid; v_kennel record; v_dead record; v_unassigned record;
  v_id uuid := gen_random_uuid(); v_today date := shelter_today(); v_died date; v_msg text; v_detail text; v_out text := '';
begin
  v_died := v_today - 5;
  select e.id, e.zone_id, e.shelter_id into v_kennel from enclosures e join zones z on z.id = e.zone_id where z.name <> 'Lifecycle' limit 1;
  v_shelter := v_kennel.shelter_id;
  select e.id, e.zone_id into v_dead from enclosures e join zones z on z.id = e.zone_id where z.name = 'Lifecycle' and e.name = 'Deceased' and e.shelter_id = v_shelter;
  insert into residents (id, shelter_id, name, species, intake_date) values (v_id, v_shelter, 'Harness 0686', 'dog', v_today - 40);
  insert into placement_history (resident_id, shelter_id, placement_type, start_date, zone_id, enclosure_id)
    values (v_id, v_shelter, 'Intake', (v_today - 40)::timestamptz, v_kennel.zone_id, v_kennel.id);

  -- 1. A death earlier than an entry is refused and names it.
  insert into weight (resident_id, shelter_id, date, weight_kg) values (v_id, v_shelter, v_today - 2, 10);
  begin
    insert into placement_history (resident_id, shelter_id, placement_type, start_date, zone_id, enclosure_id)
      values (v_id, v_shelter, 'Deceased', (v_died + time '12:00')::timestamp at time zone shelter_time_zone(), v_dead.zone_id, v_dead.id);
    raise exception 'FAILED: death earlier than an entry was accepted';
  exception when restrict_violation then
    get stacked diagnostics v_msg = message_text, v_detail = pg_exception_detail;
    if v_msg <> 'deceased.entries_after_death' or v_detail not like '%weight:' || (v_today - 2) || '%' then raise exception 'FAILED 1: % %', v_msg, v_detail; end if;
    v_out := v_out || ' [death refused, named ' || v_detail || ']';
  end;
  delete from weight where resident_id = v_id;
  insert into placement_history (resident_id, shelter_id, placement_type, start_date, zone_id, enclosure_id)
    values (v_id, v_shelter, 'Deceased', (v_died + time '12:00')::timestamp at time zone shelter_time_zone(), v_dead.zone_id, v_dead.id);
  if not resident_is_deceased(v_id) then raise exception 'FAILED: not deceased'; end if;

  -- 2. On the death day saves; the day after is refused.
  insert into weight (resident_id, shelter_id, date, weight_kg) values (v_id, v_shelter, v_died, 11);
  v_out := v_out || ' [weight on death day saved]';
  begin
    insert into weight (resident_id, shelter_id, date, weight_kg) values (v_id, v_shelter, v_died + 1, 12);
    raise exception 'FAILED: day after accepted';
  exception when restrict_violation then
    get stacked diagnostics v_msg = message_text;
    if v_msg <> 'deceased.dated_after_death' then raise exception 'FAILED 2: %', v_msg; end if;
    v_out := v_out || ' [day after refused]';
  end;
  begin
    update weight set date = v_died + 1 where resident_id = v_id;
    raise exception 'FAILED: re-dating after death accepted';
  exception when restrict_violation then v_out := v_out || ' [re-date refused]';
  end;

  -- 3. A move after the death is refused, and so is a back-dated one.
  begin
    insert into placement_history (resident_id, shelter_id, placement_type, start_date, zone_id, enclosure_id)
      values (v_id, v_shelter, 'ChangeEnclosure', now(), v_kennel.zone_id, v_kennel.id);
    raise exception 'FAILED: move after death accepted';
  exception when restrict_violation then
    get stacked diagnostics v_msg = message_text;
    if v_msg <> 'deceased.dated_after_death' then raise exception 'FAILED 3: %', v_msg; end if;
    v_out := v_out || ' [move after refused]';
  end;
  begin
    insert into placement_history (resident_id, shelter_id, placement_type, start_date, zone_id, enclosure_id)
      values (v_id, v_shelter, 'ChangeEnclosure', (v_died - 1)::timestamptz, v_kennel.zone_id, v_kennel.id);
    raise exception 'FAILED: back-dated move accepted';
  exception when restrict_violation then v_out := v_out || ' [back-dated move refused]';
  end;

  -- 4. Details, late bill visit, cost, procedure, removal: as for a living animal within the date.
  update residents set name = 'Harness 0686 renamed', microchip_number = '900000000000001', microchip_implanted_on = v_died where id = v_id;
  begin
    update residents set microchip_implanted_on = v_died + 1 where id = v_id;
    raise exception 'FAILED: chip date after death accepted';
  exception when restrict_violation then null;
  end;
  insert into clinic_visits (resident_id, shelter_id, appointment_date, status, on_site) values (v_id, v_shelter, (v_died + time '15:00')::timestamp at time zone shelter_time_zone(), 'completed', true);
  update clinic_visits set notes = 'late bill' where resident_id = v_id;
  begin
    insert into clinic_visits (resident_id, shelter_id, appointment_date, status, on_site) values (v_id, v_shelter, ((v_died + 1) + time '01:00')::timestamp at time zone shelter_time_zone(), 'completed', true);
    raise exception 'FAILED: visit after death accepted';
  exception when restrict_violation then null;
  end;
  delete from weight where resident_id = v_id;
  v_out := v_out || ' [rename, chip, visit+notes, delete ok; later chip and visit refused]';
  raise exception 'HARNESS-OK %', v_out;
end $$;
rollback;
