-- consumer: src/app/management/files/page.tsx
--
-- #dnfil t2/t3: filed donation receipts appear on the Files page under Finances > Donations > year.
-- file_index is widened (as 0568 did for project, maintenance and outing photos): nothing is copied, and donation_receipts' own
-- select policy (donation.receipt, or reports.finance read) plus the shelter rules keep deciding every row. Files stays behind files.browse.
-- A receipt not yet filed to Drive (drive_file_id null) has no file to open, so it is not listed.
-- The row's name is the receipt number, never the donor. A voided receipt carries its own owner_type so the page can say so in either language.
-- Drop and recreate in 0568's order. Same security_invoker, same grants as 0568. Nothing is given to any role. Re-runnable.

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
  union all
  -- Filed donation receipts (0584). Named by number, dated by the day issued; the donor appears nowhere in this row.
  select d.id, d.shelter_id, case when d.voided_at is null then 'donation_receipt' else 'donation_receipt_void' end,
         null::uuid, 'donations', null::uuid, null, d.issued_on,
         coalesce(d.drive_saved_at, d.issued_at), d.issued_by, d.number || '.pdf', null, d.drive_file_id
  from public.donation_receipts d
  where d.drive_file_id is not null
)
select f.*,
       -- The agreed Drive tree (docs/drive-folder-convention.md): the top folder an area sits under, and a bill's or receipt's year.
       case f.area when 'bills' then 'finances' when 'donations' then 'finances' when 'residents' then 'residents' else 'projects' end as parent_area,
       case when f.area in ('bills', 'donations') then coalesce(extract(year from f.date_taken)::int::text, 'Undated') end as year,
       coalesce(r.name, pf.name, mt.title, ev.title) as group_name
from f
left join public.residents r on f.area = 'residents' and r.id = f.group_id
left join public.project_folders pf on f.area = 'projects' and pf.id = f.group_id
left join public.maintenance mt on f.area = 'maintenance' and mt.id = f.group_id
left join public.fundraising_events ev on f.area = 'events' and ev.id = f.group_id
where (select has_permission('files.browse', 'read'));

comment on view public.file_index is
  'Every file hanging off a record (0494, #fbrow), filed donation receipts too (0584). security_invoker: each source table''s own select policy decides every row. Read only.';

revoke all on public.file_index from anon, authenticated, service_role;
grant select on public.file_index to authenticated, service_role;

create view public.file_index_groups
with (security_invoker = on)
as
select parent_area, area, year, group_id, group_name, count(*)::int as file_count, max(uploaded_at) as latest_uploaded_at
from public.file_index
group by parent_area, area, year, group_id, group_name;

revoke all on public.file_index_groups from anon, authenticated, service_role;
grant select on public.file_index_groups to authenticated, service_role;

notify pgrst, 'reload schema';

create view public.file_index_areas
with (security_invoker = on)
as
select parent_area, area, count(*)::int as file_count
from public.file_index
group by parent_area, area;

revoke all on public.file_index_areas from anon, authenticated, service_role;
grant select on public.file_index_areas to authenticated, service_role;

notify pgrst, 'reload schema';
