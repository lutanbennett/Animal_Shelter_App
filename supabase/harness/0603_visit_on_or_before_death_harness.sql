-- #blimp t62 (0603): a clinic visit on a deceased animal is accepted on or before the day of death, refused after; other records stay refused.
-- Run: node scripts/run-harness.mjs supabase/harness/0603_visit_on_or_before_death_harness.sql   (passes by raising 'HARNESS OK 0603 visit on or before death')
-- NOTE: sends no request.jwt.claims, so it proves the trigger only, not shelter scoping or anon.
begin;
do $$
declare sh uuid; res uuid; enc uuid; died timestamptz := now() - interval '3 days'; vis uuid; ok boolean; tz text := shelter_time_zone();
begin
  select e.id, z.shelter_id into enc, sh from enclosures e join zones z on z.id = e.zone_id where z.name = 'Lifecycle' and e.name = 'Deceased' limit 1;
  if enc is null then raise exception 'dev has no Lifecycle/Deceased enclosure'; end if;
  select id into res from residents where shelter_id = sh and not resident_is_deceased(id) limit 1;
  if res is null then raise exception 'dev has no living resident'; end if;
  insert into placement_history (resident_id, enclosure_id, start_date, shelter_id, placement_type) values (res, enc, died, sh, 'Deceased');
  if not resident_is_deceased(res) then raise exception 'setup: not deceased'; end if;

  insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site)
    values (res, died - interval '1 day', 'completed', sh, true);
  insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site)
    values (res, died, 'completed', sh, true) returning id into vis;

  ok := false;
  begin
    insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site)
      values (res, died + interval '1 day', 'completed', sh, true);
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'a visit the day after the death was accepted'; end if;

  ok := false;
  begin
    update clinic_visits set appointment_date = died + interval '2 days' where id = vis;
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'moving a visit past the death was accepted'; end if;

  ok := false;
  begin
    insert into placement_history (resident_id, enclosure_id, start_date, shelter_id, placement_type) values (res, (select e.id from enclosures e join zones z on z.id = e.zone_id where z.name <> 'Lifecycle' and z.shelter_id = sh limit 1), now(), sh, 'ChangeEnclosure');
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'another record type was accepted on a deceased animal'; end if;

  raise exception 'HARNESS OK 0603 visit on or before death';
end $$;
rollback;
