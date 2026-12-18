-- consumer: src/app/management/files/page.tsx
--
-- #fpnav t1: the Files views carry the levels of the agreed Drive tree, so the page draws what they emit and holds no list of its own.
-- file_index gains parent_area (residents / projects / finances) and year (a bill's year from its own date, or Undated; null elsewhere).
-- Only a known DAY is stored on a bill's attachment (billAttachmentDate), so a month- or year-only bill reads Undated here.
-- Still security_invoker and still behind files.browse: the levels group rows the login can already see, never a way to one it cannot.
-- Drop and recreate, as 0494 did (columns are added mid-list). Nothing is given to any role. Re-runnable.

drop view if exists public.file_index_areas;
drop view if exists public.file_index_groups;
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
       -- The agreed Drive tree (docs/drive-folder-convention.md): the top folder an area sits under, and a bill's year.
       case f.area when 'bills' then 'finances' when 'residents' then 'residents' else 'projects' end as parent_area,
       case when f.area = 'bills' then coalesce(extract(year from f.date_taken)::int::text, 'Undated') end as year,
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
select parent_area, area, year, group_id, group_name, count(*)::int as file_count, max(uploaded_at) as latest_uploaded_at
from public.file_index
group by parent_area, area, year, group_id, group_name;

revoke all on public.file_index_groups from anon, authenticated, service_role;
grant select on public.file_index_groups to authenticated, service_role;

notify pgrst, 'reload schema';

-- The top of the tree: one row per area with its parent, so the page lists what exists and holds no list of its own (#fpnav t2).
drop view if exists public.file_index_areas;
create view public.file_index_areas
with (security_invoker = on)
as
select parent_area, area, count(*)::int as file_count
from public.file_index
group by parent_area, area;

revoke all on public.file_index_areas from anon, authenticated, service_role;
grant select on public.file_index_areas to authenticated, service_role;

notify pgrst, 'reload schema';
