-- NOTE (#wrtst t3): sets request.jwt.claims with role=authenticated on every probe, never role=anon, so it proves nothing about anon.
-- Harness for 0664_attachment_list_speed.sql and 0665: (1) playing_card_photos() gives living-at-the-shelter animals' website-approved, non-medical
-- photos, to a login holding both permissions and to nobody else; (2) the attachments read policy asks bill_owner_can() once a query for bills, not
-- once a file (fails on 0609's text). Rolls back. Run: node scripts/run-harness.mjs supabase/harness/0664_playing_card_photos.sql
begin;
do $$
declare sh uuid; osh uuid; u uuid; rid uuid; here uuid; unplaced uuid; gone uuid; other uuid; k text; line text; per_row boolean := false; e uuid;
begin
  select id into sh from public.shelters where key = 'lanna';
  select id into osh from public.shelters where id <> sh order by created_at, id limit 1;
  select id into u from auth.users where email is not null order by created_at limit 1;
  delete from public.user_roles where user_id = u;
  update public.doctors set user_id = null where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_pcp', 'ZZ pcp', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'facility.signage_print', 1, sh);

  insert into public.residents (name, resident_code, shelter_id) values ('ZZ here', 'ZZP-1', sh) returning id into here;
  insert into public.residents (name, resident_code, shelter_id) values ('ZZ unplaced', 'ZZP-4', sh) returning id into unplaced;
  insert into public.residents (name, resident_code, shelter_id) values ('ZZ gone', 'ZZP-2', sh) returning id into gone;
  insert into public.residents (name, resident_code, shelter_id) values ('ZZ other', 'ZZP-3', osh) returning id into other;
  insert into public.attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, media_kind, shelter_id) values
    ('resident', here,  'Shelter',   'zzp-yes',      'a.jpg', 'photo', sh),
    ('resident', unplaced, 'Shelter', 'zzp-unplaced', 'h.jpg', 'photo', sh),
    ('resident', here,  ' MEDICAL ', 'zzp-medical',  'b.jpg', 'photo', sh),
    ('resident', here,  'Shelter',   'zzp-both',     'c.jpg', 'photo', sh),
    ('resident', here,  'Medical',   'zzp-both',     'c.jpg', 'photo', sh),
    ('resident', here,  'Shelter',   'zzp-private',  'd.jpg', 'photo', sh),
    ('resident', here,  'Shelter',   'zzp-video',    'e.mp4', 'video', sh),
    ('resident', gone,  'Shelter',   'zzp-dead',     'f.jpg', 'photo', sh),
    ('resident', other, 'Shelter',   'zzp-elsewhere','g.jpg', 'photo', osh);
  -- Unassigned is on the page's list too (0665); 0664's own function left it out.
  select x.id into e from public.enclosures x join public.zones z on z.id = x.zone_id where x.shelter_id = sh and z.name = 'Lifecycle' and x.name = 'Unassigned';
  if e is null then raise exception 'dev has no Unassigned enclosure to test against'; end if;
  insert into public.placement_history (resident_id, placement_type, enclosure_id, start_date, shelter_id) values (unplaced, 'ChangeEnclosure', e, now(), sh);
  select id into e from public.enclosures where shelter_id = sh and name = 'Deceased';
  -- A new photo always arrives unanswered, so the answers are given afterwards.
  update public.attachments set approved_at = now() where drive_file_id like 'zzp-%' and drive_file_id <> 'zzp-private';
  update public.attachments set private_only_at = now() where drive_file_id = 'zzp-private';
  -- After the photos: a deceased animal's record is locked.
  insert into public.placement_history (resident_id, placement_type, enclosure_id, start_date, shelter_id) values (gone, 'Deceased', e, now(), sh);

  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  select string_agg(drive_file_id, ',') into k from public.playing_card_photos();
  if k is not null then raise exception 'signage alone was given photos: %', k; end if;
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, sh);
  set local role authenticated;
  select string_agg(drive_file_id, ',' order by drive_file_id) into k from public.playing_card_photos() where drive_file_id like 'zzp-%';
  if k is distinct from 'zzp-unplaced,zzp-yes' then raise exception 'wrong photos: % (want zzp-unplaced and zzp-yes)', k; end if;
  reset role;
  delete from public.role_permissions where role_id = rid and activity = 'facility.signage_print';
  set local role authenticated;
  select string_agg(drive_file_id, ',') into k from public.playing_card_photos();
  if k is not null then raise exception 'a login without signage was given photos: %', k; end if;
  reset role;

  -- A sub-select that reads a column of the row is a SubPlan run for each row; one that does not is an InitPlan, run once.
  for line in select pg_get_expr(polqual, polrelid) from pg_policy where polrelid = 'public.attachments'::regclass and polname = 'attachments_select_perm' loop
    per_row := line ~ 'WHEN ''(bill|clinic_visit)''::text THEN \(+ ?SELECT bill_owner_can\(attachments' or line ~ 'bill_names_openable_visit';
  end loop;
  if per_row then raise exception 'the attachments policy asks the bill permission once a file again'; end if;
end $$;
rollback;
