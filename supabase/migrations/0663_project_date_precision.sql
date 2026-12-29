-- consumer: src/lib/projects/queries.ts, src/lib/projects/public.ts, src/app/projects/actions.ts, src/app/admin/website/page.tsx
--
-- #pjmon t1: a project's date may be only a month and year. project_date stays a date (so ordering and sort_date are unchanged);
-- project_date_precision says whether its day is real. A month is stored as the 1st and no screen may show that day.
-- Every date already saved is a full day, so it defaults to 'day'. The two project views gain the column at the end (create or
-- replace keeps owner and grants), and the Files page's project group names start with YYYY-MM. Re-runnable. Nothing is granted.

alter table public.project_folders add column if not exists project_date_precision text not null default 'day';

alter table public.project_folders drop constraint if exists project_folders_date_precision_check;
alter table public.project_folders add constraint project_folders_date_precision_check check (
  project_date_precision = 'day'
  or (project_date_precision = 'month' and project_date is not null and extract(day from project_date) = 1)
);

create or replace view public.project_folder_summary with (security_invoker=on) as
SELECT id,
    parent_folder_id,
    top_level_category,
    name,
    summary,
    project_date,
    location,
    is_public,
    cover_attachment_id,
    drive_folder_id,
    created_at,
    updated_at,
    (( SELECT count(*) AS count
           FROM project_folders c
          WHERE (c.parent_folder_id = f.id)))::integer AS child_count,
    (( SELECT count(*) AS count
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id))))::integer AS photo_count,
    COALESCE(( SELECT a.drive_file_id
           FROM attachments a
          WHERE (a.id = f.cover_attachment_id)), ( SELECT a.drive_file_id
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id))
          ORDER BY a.sort_order, a.uploaded_at DESC
         LIMIT 1)) AS thumbnail_drive_file_id,
    private.labels_keep(jsonb_build_object('name', (labels -> 'name'::text))) AS labels,
    project_date_precision
   FROM project_folders f;

create or replace view public.public_projects as
SELECT id,
    top_level_category AS category,
    name AS title,
    summary,
    project_date,
    location,
    COALESCE(project_date, (created_at)::date) AS sort_date,
    COALESCE(( SELECT a.drive_file_id
           FROM attachments a
          WHERE ((a.id = f.cover_attachment_id) AND (a.approved_at IS NOT NULL))), ( SELECT a.drive_file_id
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id) AND (a.approved_at IS NOT NULL))
          ORDER BY a.sort_order, a.uploaded_at
         LIMIT 1)) AS cover_drive_file_id,
    (( SELECT count(*) AS count
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id) AND (a.approved_at IS NOT NULL))))::integer AS photo_count,
    private.approved_translations('project_folders'::text, id) AS translations,
    private.labels_keep(jsonb_build_object('title', (labels -> 'name'::text))) AS labels,
    project_date_precision
   FROM project_folders f
  WHERE ((is_public = true) AND (parent_folder_id IS NOT NULL) AND (text_approval = 'public_ok'::text));

create or replace view public.file_index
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
       -- A dated project folder is named "YYYY-MM name", as in Drive (projectFolderDriveName). A category keeps its plain name.
       coalesce(r.name,
                case when pf.parent_folder_id is not null and pf.project_date is not null
                     then to_char(pf.project_date, 'YYYY-MM') || ' ' || btrim(pf.name) else pf.name end,
                mt.title, ev.title) as group_name
from f
left join public.residents r on f.area = 'residents' and r.id = f.group_id
left join public.project_folders pf on f.area = 'projects' and pf.id = f.group_id
left join public.maintenance mt on f.area = 'maintenance' and mt.id = f.group_id
left join public.fundraising_events ev on f.area = 'events' and ev.id = f.group_id
where (select has_permission('files.browse', 'read'));

-- The owner 0600 gave it, said again for check-tenancy-migrations (create or replace keeps it).
alter view public.public_projects owner to rls_definer;

-- The grants each view already holds (0600, 0584), restated: nothing is added to them.
revoke all on public.project_folder_summary from public, anon, authenticated, service_role;
grant select, maintain on public.project_folder_summary to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.project_folder_summary to service_role;
grant insert, select, update, delete on public.project_folder_summary to rls_definer;

revoke all on public.public_projects from public, anon, authenticated, service_role;
grant select, maintain on public.public_projects to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_projects to service_role;
grant select on public.public_projects to anon;

revoke all on public.file_index from anon, authenticated, service_role;
grant select on public.file_index to authenticated, service_role;

notify pgrst, 'reload schema';
