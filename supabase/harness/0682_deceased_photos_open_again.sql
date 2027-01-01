-- #dclck t4 (0682): a deceased animal's photos and videos can be added, approved, moved and removed; its record, visits, procedures and
-- other files stay refused.
-- Run: node scripts/run-harness.mjs supabase/harness/0682_deceased_photos_open_again.sql   (passes by raising 'HARNESS OK 0682 deceased photos')
-- NOTE: sends no request.jwt.claims, so it proves the triggers only, not cards, shelter scoping or anon.
begin;
do $$
declare
  sh uuid; res uuid; other uuid; enc uuid; died timestamptz := now() - interval '3 days';
  photo uuid; video uuid; waiting uuid; report uuid; vis uuid; bt uuid; n int; ok boolean;
begin
  select e.id, z.shelter_id into enc, sh from enclosures e join zones z on z.id = e.zone_id where z.name = 'Lifecycle' and e.name = 'Deceased' limit 1;
  if enc is null then raise exception 'dev has no Lifecycle/Deceased enclosure'; end if;
  select id into res from residents where shelter_id = sh and not resident_is_deceased(id) limit 1;
  select id into other from residents where shelter_id = sh and id <> res and not resident_is_deceased(id) limit 1;
  if res is null or other is null then raise exception 'dev needs two living residents'; end if;

  -- made while alive: a photo, a waiting one, a blood test file and a visit
  insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, shelter_id) values ('resident', res, 'Foster', 'hx-0682-wait', sh) returning id into waiting;
  insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site) values (res, died - interval '2 days', 'completed', sh, true) returning id into vis;
  insert into blood_tests (resident_id, date, shelter_id, blood_test_type_id)
    select res, (died - interval '2 days')::date, sh, id from blood_test_types where shelter_id = sh limit 1 returning id into bt;
  if bt is null then raise exception 'setup: no blood test type on dev'; end if;
  insert into attachments (owner_type, owner_id, drive_file_id, shelter_id) values ('blood_test', bt, 'hx-0682-lab', sh) returning id into report;

  insert into placement_history (resident_id, enclosure_id, start_date, shelter_id, placement_type) values (res, enc, died, sh, 'Deceased');
  if not resident_is_deceased(res) then raise exception 'setup: not deceased'; end if;

  -- photos and videos: add, approve, move folder, move to another animal, remove
  insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, shelter_id) values ('resident', res, 'Shelter', 'hx-0682-photo', sh) returning id into photo;
  insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, shelter_id, media_kind) values ('resident', res, 'Shelter', 'hx-0682-video', sh, 'video') returning id into video;
  update attachments set approved_at = now() where id in (waiting, video);
  select count(*) into n from attachments where id in (waiting, video) and approved_at is not null;
  if n <> 2 then raise exception 'approval did not stick: %', n; end if;
  update attachments set sub_folder = 'Foster' where id in (photo, video);
  update attachments set owner_id = other where id = photo;
  update attachments set owner_id = res where id = photo;
  delete from attachments where id in (photo, video, waiting);
  select count(*) into n from attachments where id in (photo, video, waiting);
  if n <> 0 then raise exception 'remove did not stick: %', n; end if;

  -- still refused: the record
  ok := false;
  begin update residents set name = name || ' x' where id = res; exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'the record was editable'; end if;
  -- a visit and a procedure after the death
  ok := false;
  begin insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site) values (res, died + interval '1 day', 'completed', sh, true);
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'a visit after the death was accepted'; end if;
  ok := false;
  begin insert into procedures (resident_id, procedure_type_id, date, shelter_id) select res, id, (died + interval '1 day')::date, sh from procedure_types where shelter_id = sh limit 1;
  exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'a procedure after the death was accepted'; end if;
  -- a blood test's file: adding allowed (0577), changing and removing refused
  insert into attachments (owner_type, owner_id, drive_file_id, shelter_id) values ('blood_test', bt, 'hx-0682-late', sh);
  ok := false;
  begin update attachments set file_name = 'x' where id = report; exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'a lab file was editable'; end if;
  ok := false;
  begin delete from attachments where id = report; exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'a lab file was removable'; end if;
  -- a lab file cannot be turned into a photo
  ok := false;
  begin update attachments set owner_type = 'resident', owner_id = res where id = report; exception when restrict_violation then ok := true; end;
  if not ok then raise exception 'a lab file was re-homed as a photo'; end if;

  raise exception 'HARNESS OK 0682 deceased photos';
end $$;
rollback;
