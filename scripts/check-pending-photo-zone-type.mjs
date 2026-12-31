// Rollback harness for 0679 (#phzon t1, #phtyp t1) against DEV only. One transaction; a deliberate raise carries the evidence, so nothing
// commits.   node scripts/check-pending-photo-zone-type.mjs
// Proves: existing rows read Shelter, photo, no zone; a zone-only row suggests exactly the residents anywhere in the zone at taken_at; an
// enclosure still wins over a zone; assigning keeps the type and a video, and a video never becomes the profile photo; a held photo may carry a
// zone and a type, and no other held type may carry a zone. It proves nothing about access or anon: check-pending-photos.mjs does that for the table.
import { loadEnv, projectRef } from "./lib/env.mjs";
const env = loadEnv("test");
const ref = projectRef(env);
if (ref !== "qxkmhwybjggxvsfxsxbd") throw new Error(`refusing: ${ref} is not the dev project`);

const sql = `
begin;
do $h$
declare
  v_admin uuid; v_shelter uuid; v_zone uuid; v_zone2 uuid; e1 uuid; e2 uuid; e3 uuid; r1 uuid; r2 uuid; r3 uuid;
  v_pend uuid; v_vid uuid; v_n int; v_cnt int; v_old int; v_att attachments; v_prof text; v_pt placement_type; v_old_row uuid;
begin
  select count(*) into v_old from pending_photos where photo_type <> 'Shelter' or media_kind <> 'photo' or zone_id is not null;
  if v_old <> 0 then raise exception 'FAIL A existing rows not Shelter/photo/no zone: %', v_old; end if;

  select ur.user_id, r.shelter_id into v_admin, v_shelter from user_roles ur join roles r on r.id = ur.role_id
    join shelters s on s.id = r.shelter_id where ur.archived_at is null and r.is_admin and s.key = 'lanna' limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter)::text, true);

  -- Three new residents, so no existing placement is in the way; all rolled back.
  insert into residents (name, species, shelter_id) select 'h0679 one', species, v_shelter from residents where shelter_id = v_shelter limit 1 returning id into r1;
  insert into residents (name, species, shelter_id) select 'h0679 two', species, v_shelter from residents where shelter_id = v_shelter limit 1 returning id into r2;
  insert into residents (name, species, shelter_id) select 'h0679 three', species, v_shelter from residents where shelter_id = v_shelter limit 1 returning id into r3;
  if v_admin is null or r3 is null then raise exception 'SETUP missing data'; end if;
  insert into zones (name, shelter_id) values ('h0679 zone', v_shelter) returning id into v_zone;
  insert into zones (name, shelter_id) values ('h0679 other', v_shelter) returning id into v_zone2;
  insert into enclosures (name, zone_id, shelter_id) values ('h0679 a', v_zone, v_shelter) returning id into e1;
  insert into enclosures (name, zone_id, shelter_id) values ('h0679 b', v_zone, v_shelter) returning id into e2;
  insert into enclosures (name, zone_id, shelter_id) values ('h0679 c', v_zone2, v_shelter) returning id into e3;
  select placement_type into v_pt from placement_history where shelter_id = v_shelter and enclosure_id is not null and placement_type::text <> 'Deceased' limit 1;
  insert into placement_history (resident_id, placement_type, start_date, zone_id, enclosure_id, shelter_id) values
    (r1, v_pt, '2031-01-01', v_zone, e1, v_shelter), (r2, v_pt, '2031-01-01', v_zone, e2, v_shelter), (r3, v_pt, '2031-01-01', v_zone2, e3, v_shelter);

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into pending_photos (zone_id, drive_file_id, taken_at, uploaded_by, photo_type) values (v_zone, 'h0679z', '2031-01-15', v_admin, 'Foster') returning id into v_pend;
  select count(*), count(*) filter (where resident_id in (r1, r2)) into v_cnt, v_n from pending_photo_candidates(v_pend);
  reset role;
  if v_n <> 2 or v_cnt <> 2 then raise exception 'FAIL B zone candidates % of %', v_n, v_cnt; end if;
  update pending_photos set taken_at = '2030-06-01' where id = v_pend;
  select count(*) into v_cnt from pending_photo_candidates(v_pend) where resident_id in (r1, r2);
  if v_cnt <> 0 then raise exception 'FAIL B2 zone candidates before they moved in: %', v_cnt; end if;
  update pending_photos set taken_at = '2031-01-15', enclosure_id = e1 where id = v_pend;
  select count(*), count(*) filter (where resident_id = r1) into v_cnt, v_n from pending_photo_candidates(v_pend);
  if v_n <> 1 or v_cnt <> 1 then raise exception 'FAIL C enclosure should win % of %', v_n, v_cnt; end if;

  set local role authenticated;
  select * into v_att from assign_pending_photo(v_pend, jsonb_build_array(jsonb_build_object('resident_id', r1, 'drive_file_id', 'h0679z')));
  reset role;
  if v_att.sub_folder <> 'Foster' or v_att.media_kind <> 'photo' then raise exception 'FAIL D type %, %', v_att.sub_folder, v_att.media_kind; end if;

  update residents set profile_photo_drive_file_id = null where id = r2;
  set local role authenticated;
  insert into pending_photos (zone_id, drive_file_id, taken_at, uploaded_by, photo_type, media_kind) values (v_zone, 'h0679v', '2031-01-15', v_admin, 'Adoption', 'video') returning id into v_vid;
  select * into v_att from assign_pending_photo(v_vid, jsonb_build_array(jsonb_build_object('resident_id', r2, 'drive_file_id', 'h0679v')));
  reset role;
  select profile_photo_drive_file_id into v_prof from residents where id = r2;
  if v_att.sub_folder <> 'Adoption' or v_att.media_kind <> 'video' or v_prof is not null then raise exception 'FAIL E video %, %, profile %', v_att.sub_folder, v_att.media_kind, v_prof; end if;

  begin
    insert into pending_photos (drive_file_id, uploaded_by, photo_type, shelter_id) values ('h0679m', v_admin, 'Medical', v_shelter);
    raise exception 'FAIL F Medical accepted';
  exception when check_violation then null; end;

  insert into drive_holding (shelter_id, disconnected_since) values (v_shelter, now())
    on conflict (shelter_id) do update set disconnected_since = now();
  insert into held_files (shelter_id, inbox, record_owner_type, record_zone_id, record_folder, record_date, file_name, mime_type, size_bytes, platform_file_id, uploaded_by)
    values (v_shelter, 'record', 'pending_photo', v_zone, 'Foster', '2031-01-15', 'a.mp4', 'video/mp4', 1, 'h0679held', v_admin);
  begin
    insert into held_files (shelter_id, inbox, record_owner_type, record_owner_id, record_zone_id, file_name, mime_type, size_bytes, platform_file_id)
      values (v_shelter, 'record', 'clinic_visit', gen_random_uuid(), v_zone, 'a.jpg', 'image/jpeg', 1, 'h0679held2');
    raise exception 'FAIL G a zone on another held type accepted';
  exception when check_violation then null; end;
  set local role authenticated;
  select count(*) into v_n from held_files_list() where owner_name = 'h0679 zone';
  reset role;
  if v_n <> 1 then raise exception 'FAIL H held list zone name %', v_n; end if;

  raise exception 'HARNESS-OK (approved_at after Assign and approve: %) existing rows Shelter/photo/no zone | zone suggests the 2 living in it, none before | enclosure wins over zone | Foster kept on assign | Adoption video kept, no profile photo | Medical refused | held photo keeps zone and type, no other held type takes a zone, admin list names the zone', coalesce(v_att.approved_at::text, 'null');
end;
$h$;
rollback;
`;

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query: sql }),
});
const text = await res.text();
let msg = text;
try { msg = JSON.parse(text).message ?? text; } catch {}
console.log(`status ${res.status}`);
console.log(msg);
process.exitCode = /HARNESS-OK/.test(msg) ? 0 : 1;
