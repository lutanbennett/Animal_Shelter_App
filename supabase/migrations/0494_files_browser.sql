-- consumer: src/app/management/files/page.tsx
--
-- #fbrow stage 1: the files page browses the DATABASE INDEX, never the Drive tree.
-- 1. Activity files.browse (Read/None: nothing on the page writes) and the card browse_files, which grants that read and NOTHING else.
-- 2. View file_index: a union over the file tables, security_invoker, so each table's own select policy (cards and shelter) decides
--    every row. The card only opens the page; it can never widen what a login reads.
--    Medical resident photos additionally require photos.medical_add (#fbrow done-when): the table's own policy asks
--    photos.resident_medical, and a flat list needs the stricter test as well, never instead.
-- Columns are filterable on purpose, so a flattened list (all medical files from a month) is a where / group by, not a rewrite.
-- Left out: pointer columns on records (profile photo, logos, labels, covers), site/shop/merch pictures, memes, reels, receipts,
-- foundation papers, pending and unsorted uploads. None of them is "a file hanging off an owning record" in the same sense.
-- Nothing is given to any role and Admin gets nothing. Re-runnable.

select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

insert into permission_activities (key, kind, area, sort)
values ('files.browse', 'readonly', 'management', 97)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values ('browse_files', 'files.browse', 1)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'browse_files', f.id from features f where f.key = 'photos_videos_social'
on conflict (card) do update set feature_id = excluded.feature_id;

select set_config('request.headers', '', true);

drop view if exists public.file_index;

create view public.file_index
with (security_invoker = on)
as
with f as (
  -- Resident files, including those hanging off a resident's blood test, procedure or clinic visit.
  select a.id, a.shelter_id, a.owner_type::text as owner_type, a.owner_id,
         case when a.owner_type::text in ('resident', 'blood_test', 'procedure', 'clinic_visit') then 'residents'
              when a.owner_type::text = 'project' then 'projects'
              when a.owner_type::text = 'maintenance' then 'maintenance'
              when a.owner_type::text = 'event' then 'events'
              else 'bills' end as area,
         case a.owner_type::text when 'resident' then a.owner_id when 'blood_test' then bt.resident_id
              when 'procedure' then pr.resident_id when 'clinic_visit' then cv.resident_id
              when 'project' then a.owner_id when 'maintenance' then a.owner_id when 'event' then a.owner_id end as group_id,
         case when a.owner_type::text = 'resident' then a.sub_folder end as category,
         a.date_taken, a.uploaded_at, a.uploaded_by, a.file_name, a.media_kind::text as media_kind, a.drive_file_id
  from public.attachments a
  left join public.blood_tests bt on a.owner_type::text = 'blood_test' and bt.id = a.owner_id
  left join public.procedures pr on a.owner_type::text = 'procedure' and pr.id = a.owner_id
  left join public.clinic_visits cv on a.owner_type::text = 'clinic_visit' and cv.id = a.owner_id
  where a.owner_type::text <> 'resident'
     or lower(btrim(coalesce(a.sub_folder, ''), E' \t\r\n\f\v')) <> 'medical'
     or (select has_permission('photos.medical_add'))
  union all
  select p.id, p.shelter_id, 'project', p.project_folder_id, 'projects', p.project_folder_id, null, null::date,
         p.uploaded_at, p.uploaded_by, null, null, p.drive_file_id
  from public.project_photos p
  union all
  select m.id, m.shelter_id, 'maintenance', m.maintenance_id, 'maintenance', m.maintenance_id, null, null::date,
         m.uploaded_at, m.uploaded_by, null, null, m.drive_file_id
  from public.maintenance_photos m
  union all
  select o.id, o.shelter_id, 'community_outing', o.outing_id, 'outreach', o.outing_id, null, null::date,
         o.uploaded_at, o.uploaded_by, o.file_name, null, o.drive_file_id
  from public.community_outing_photos o
)
select f.*,
       coalesce(r.name, pf.name, mt.title, ev.title) as group_name
from f
left join public.residents r on f.area = 'residents' and r.id = f.group_id
left join public.project_folders pf on f.area = 'projects' and pf.id = f.group_id
left join public.maintenance mt on f.area = 'maintenance' and mt.id = f.group_id
left join public.fundraising_events ev on f.area = 'events' and ev.id = f.group_id
where (select has_permission('files.browse', 'read'));

comment on view public.file_index is
  'Every file hanging off a record (0494, #fbrow). security_invoker: each source table''s own select policy decides every row. Read only.';

revoke all on public.file_index from anon, authenticated, service_role;
grant select on public.file_index to authenticated, service_role;

-- The groups of one area, so the page can page through owners without reading every file.
drop view if exists public.file_index_groups;
create view public.file_index_groups
with (security_invoker = on)
as
select area, group_id, group_name, count(*)::int as file_count, max(uploaded_at) as latest_uploaded_at
from public.file_index
group by area, group_id, group_name;

revoke all on public.file_index_groups from anon, authenticated, service_role;
grant select on public.file_index_groups to authenticated, service_role;

notify pgrst, 'reload schema';
