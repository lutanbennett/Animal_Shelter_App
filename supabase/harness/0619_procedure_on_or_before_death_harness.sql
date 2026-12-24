-- 0619: a procedure on a deceased animal is accepted on or before the day of death, refused after; a visit is still accepted likewise; other records stay refused.
-- Run: node scripts/run-harness.mjs supabase/harness/0619_procedure_on_or_before_death_harness.sql   (passes by raising 'HARNESS OK 0619 procedure on or before death')
-- NOTE: sends no request.jwt.claims, so it proves the trigger only, not shelter scoping or anon.
begin;
do $$
declare sh uuid; res uuid; enc uuid; ptype uuid; died timestamptz := now() - interval '3 days'; dday date; proc uuid; ok boolean;
begin
  select e.id, z.shelter_id into enc, sh from enclosures e join zones z on z.id = e.zone_id where z.name = 'Lifecycle' and e.name = 'Deceased' limit 1;
  if enc is null then raise exception 'dev has no Lifecycle/Deceased enclosure'; end if;
  select id into res from residents where shelter_id = sh and not resident_is_deceased(id) limit 1;
  if res is null then raise exception 'dev has no living resident'; end if;
  select id into ptype from procedure_types where shelter_id = sh limit 1;
  if ptype is null then raise exception 'dev has no procedure type'; end if;
  insert into placement_history (resident_id, enclosure_id, start_date, shelter_id, placement_type) values (res, enc, died, sh, 'Deceased');
  if not resident_is_deceased(res) then raise exception 'setup: not deceased'; end if;
  dday := (died at time zone shelter_time_zone())::date;

  insert into procedures (resident_id, procedure_type_id, date, shelter_id) values (res, ptype, dday - 1, sh);
  insert into procedures (resident_id, procedure_type_id, date, shelter_id) values (res, ptype, dday, sh) returning id into proc;

  ok := false;
  begin
    insert into procedures (resident_id, procedure_type_id, date, shelter_id) values (res, ptype, dday + 1, sh);
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'a procedure the day after the death was accepted'; end if;

  ok := false;
  begin
    update procedures set date = dday + 2 where id = proc;
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'moving a procedure past the death was accepted'; end if;

  insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site) values (res, died, 'completed', sh, true);
  ok := false;
  begin
    insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site) values (res, died + interval '1 day', 'completed', sh, true);
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'a visit the day after the death was accepted';  end if;

  ok := false;
  begin
    insert into weight (resident_id, date, weight_kg, shelter_id) values (res, dday - 1, 5, sh);
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'another record type was accepted on a deceased animal'; end if;

  raise exception 'HARNESS OK 0619 procedure on or before death';
end $$;
rollback;
