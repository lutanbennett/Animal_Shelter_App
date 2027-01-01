-- consumer: src/app/adopt/journey/[id]/page.tsx, src/app/adopt/[id]/origin/page.tsx
--
-- #jyorg t1: the journey page shows an adopted animal's origin story and approved origin media.
-- public_origin_stories (0659) and public_origin_media (0674) left out every adopted animal. Both now also list the animals in
-- public_recent_adoptions: the SAME publication gate (open Adopt placement within 90 days, public, text approved, not deceased),
-- asked of that view rather than copied, so the two cannot drift apart. Every approval condition of each view stays.
-- public_drive_files() (0674) reads public_origin_media, so the file proxy follows without a change.
-- No card added, no role named. Re-runnable. TO UNDO: re-create the two views from 0659 and 0674.

create or replace view public.public_origin_stories as
select r.id as resident_id, o.id as origin_id, o.website_story_public as story,
       private.approved_translations('group_origins'::text, o.id) as translations
  from residents r
  join group_origins o on o.id = r.group_origin_id and o.shelter_id = r.shelter_id
 where ((r.id in (select on_website.resident_id from private.on_website)
         and coalesce((select s.current_status from private.resident_current_state s where s.resident_id = r.id), 'Resident')
             <> all (array['Deceased', 'Adopted']))
        or r.id in (select a.resident_id from public.public_recent_adoptions a))
   and r.text_approval = 'public_ok'
   and o.text_approval = 'public_ok'
   and o.website_story_public is not null;
alter view public.public_origin_stories owner to rls_definer;
revoke all on public.public_origin_stories from public, anon, authenticated, service_role;
grant select on public.public_origin_stories to anon, authenticated, service_role;

create or replace view public.public_origin_media as
select r.id as resident_id, a.drive_file_id, a.media_kind, a.uploaded_at
  from residents r
  join group_origins o on o.id = r.group_origin_id and o.shelter_id = r.shelter_id
  join attachments a on a.owner_id = o.id and a.shelter_id = o.shelter_id and a.owner_type::text = 'group_origin'
 where ((r.id in (select on_website.resident_id from private.on_website)
         and coalesce((select s.current_status from private.resident_current_state s where s.resident_id = r.id), 'Resident')
             <> all (array['Deceased', 'Adopted']))
        or r.id in (select x.resident_id from public.public_recent_adoptions x))
   and a.approved_at is not null
   and lower(btrim(coalesce(a.sub_folder, ''))) <> 'medical';
alter view public.public_origin_media owner to rls_definer;
revoke all on public.public_origin_media from public, anon, authenticated, service_role;
grant select on public.public_origin_media to anon, authenticated, service_role;

notify pgrst, 'reload schema';
