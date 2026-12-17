-- #rxcap t4 (0559): a login holding only medical.prescriptions writes a prescription with every new column set and one with
-- none, and reads a medicine's strength through picker_medications; the constraints refuse bad shapes.
-- Run: node scripts/run-harness.mjs supabase/harness/prescription_capture_columns.sql
--      (passes by raising 'HARNESS OK prescription capture')
begin;
do $$
declare u uuid; sh uuid; rid uuid; res uuid; med uuid; att uuid; p1 uuid; p2 uuid; n int; refused boolean;
begin
  select r.shelter_id, r.id into sh, res from residents r
    join resident_current_state s on s.resident_id = r.id where not s.is_deceased order by r.created_at limit 1;
  if res is null then raise exception 'dev has no living resident'; end if;
  insert into public.medication (name, dose_unit, shelter_id) values ('ZZ harness drug', 'tablet', sh) returning id into med;
  update public.medication set strength_value = 400, strength_unit = 'mg' where id = med;
  insert into public.attachments (owner_type, owner_id, purpose, drive_file_id, file_name, shelter_id)
    values ('clinic_visit', gen_random_uuid(), 'report', 'zz-rx-1', 'report.pdf', sh) returning id into att;

  refused := false;
  begin update public.medication set strength_unit = null where id = med;
  exception when check_violation then refused := true; end;
  if not refused then raise exception 'a strength with no unit was accepted'; end if;

  select id into u from auth.users where email is not null order by created_at limit 1;
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_rx_only', 'ZZ rx only', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.prescriptions', 2, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);

  insert into public.prescriptions (resident_id, medication_id, start_date, source_attachment_id, source_sentence, values_as_read, owner_supplied)
    values (res, med, current_date, att, 'ZZ 1 tab q12h', '{"dose":"1 tab"}', true) returning id into p1;
  insert into public.prescriptions (resident_id, medication_id, start_date) values (res, med, current_date) returning id into p2;
  select count(*) into n from public.prescriptions where id = p1 and source_attachment_id = att
    and source_sentence = 'ZZ 1 tab q12h' and values_as_read ->> 'dose' = '1 tab' and owner_supplied;
  if n <> 1 then raise exception 'the new columns did not read back'; end if;
  select count(*) into n from public.prescriptions where id = p2 and source_attachment_id is null
    and source_sentence is null and values_as_read is null and owner_supplied is null;
  if n <> 1 then raise exception 'a row with none set is not all null'; end if;
  select count(*) into n from public.picker_medications where id = med and strength_value = 400 and strength_unit = 'mg';
  if n <> 1 then raise exception 'the picker does not carry the strength'; end if;
  select count(*) into n from public.medication where id = med;
  if n <> 0 then raise exception 'a prescriptions-only login read the medication table'; end if;

  refused := false;
  begin update public.prescriptions set values_as_read = '[1]' where id = p1;
  exception when check_violation then refused := true; end;
  if not refused then raise exception 'values_as_read took a non-object'; end if;
  reset role;

  delete from public.attachments where id = att;
  select count(*) into n from public.prescriptions where id = p1 and source_attachment_id is null and source_sentence is not null;
  if n <> 1 then raise exception 'deleting the attachment did not just clear the reference'; end if;
  raise exception 'HARNESS OK prescription capture';
end $$;
rollback;
