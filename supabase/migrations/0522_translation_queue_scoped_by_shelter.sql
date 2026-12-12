-- consumer: src/lib/translations/queries.ts, src/app/management/translations/page.tsx
--
-- #trsav. Management → Translations listed EVERY shelter's prose, and "Save & approve" then failed on every row that was
-- not this shelter's with "That translation no longer exists — the original may have been cleared".
--
-- WHY. The screen reads public.translation_queue (owned by rls_definer, so bound by the policies on translations), but
-- that is a wrapper over private.translation_queue, which is owned by POSTGRES. On Supabase postgres has BYPASSRLS, so
-- 0392's and 0476's RESTRICTIVE shelter_scope_select never ran for a single row the screen listed. approveTranslation()
-- re-reads the row from the TABLE before it writes, and that read IS scoped — so the pre-read came back empty and the
-- action reported the row as gone. It was not gone; it was another shelter's.
--   MEASURED ON DEV, 2026-12-11, one login holding only the Translations card, with its x-shelter-id header: the view
--   returned site_pages rows whose ids a direct read of translations returned as absent, and PATCHing one matched no
--   row. 217 of the 243 open rows the screen listed belonged to other shelters. After this file: the view returns a row
--   the table also returns, the PATCH matches it, and Save & approve saves and reads back after a reload.
--
-- WHAT THIS DOES. The row filter shelter_scope_select applies, in its own words, in the view that does the bypassing:
-- a signed-in request sees its own shelter's rows, a platform_content row (which belongs to no shelter) stays visible to
-- everyone because the Product site section reads it, and a trusted caller (service role, scripts, cron) is unfiltered,
-- which is what scripts/check-shelter-friends.mjs and the translations-open check depend on.
--
-- WHY THE FILTER AND NOT `owner to rls_definer`, which is what the tenancy check offers first. This view names the record
-- a string belongs to — the resident, the website page, the maintenance job — by subquery, and it is postgres-owned on
-- purpose so that 0263's works_with_translations() gate can let a translations-only login see WHICH record a string
-- belongs to without being able to read the record. Handing it to rls_definer would put those subqueries under the
-- caller's own card policies and empty record_label for every resident row. Narrowing the rows is the fault; the naming
-- is the design, and it is now safe because the rows are this shelter's before any name is looked up. The exception is
-- recorded by name in scripts/lib/tenancy-catalogue.mjs ALLOWED, so it cannot outlive the object.
--
-- Columns and their order are unchanged (0364's and 0264's bodies), so nothing reading either view by name changes.
-- Re-runnable (it drops and re-creates). To undo: re-create private.translation_queue from 0364 without the final where
-- clause, and delete the ALLOWED entry in the same change.

-- Both views are DROPPED and re-created rather than replaced: create or replace view cannot change a view's shape,
-- and re-creating is also what makes this file land the same way whatever either view currently holds. Owners and
-- grants are re-asserted here rather than inherited, so reading this file tells you who runs each view.
-- One transaction (the runner commits per file), so there is no moment when the app sees a missing view. No cascade:
-- if anything has come to depend on either view since, this file must fail loudly rather than drop it.
drop view if exists public.translation_queue;
drop view if exists private.translation_queue;

-- 1. the naming view, postgres-owned as before (see above), now scoped to the caller's shelter.
create view private.translation_queue as
select t.id,
       t.table_name,
       t.row_id,
       t.column_name,
       f.tier,
       t.source_lang,
       t.target_lang,
       t.source_text,
       t.reviewed_source_text,
       t.text,
       t.status,
       t.engine,
       t.reviewed_by,
       t.reviewed_at,
       t.created_at,
       t.updated_at,
       case t.table_name
         when 'residents' then (
           select r.name || coalesce(' (' || r.resident_code || ')', '')
             from residents r where r.id = t.row_id)
         when 'project_folders' then (
           select p.name from project_folders p where p.id = t.row_id)
         when 'attachments' then (
           select p.name || ' — ' || coalesce(a.file_name, a.drive_file_id)
             from attachments a join project_folders p on p.id = a.owner_id
            where a.id = t.row_id)
         when 'maintenance' then (
           select coalesce(m.job_code || ' · ', '') || m.title
             from maintenance m where m.id = t.row_id)
         when 'site_pages' then (
           select 'Website · ' || p.title from site_pages p where p.id = t.row_id)
         when 'shelter_friends' then (
           select 'Shelter Friend · ' || coalesce(c.name, s.name)
             from shelter_friends sf
             left join contacts c on c.id = sf.contact_id
             left join suppliers s on s.id = sf.supplier_id
            where sf.id = t.row_id)
         when 'recurring_jobs' then (
           select 'Recurring job · ' || j.title from recurring_jobs j where j.id = t.row_id)
         when 'adoption_updates' then (
           select 'Adopter update · ' || r.name from adoption_updates u join residents r on r.id = u.resident_id where u.id = t.row_id)
         when 'map_rooms' then (
           select 'Map room · ' || mr.name from map_rooms mr where mr.id = t.row_id)
         else null
       end as record_label,
       case t.table_name
         when 'residents' then '/residents/' || t.row_id
         when 'project_folders' then '/projects/' || t.row_id
         when 'attachments' then (
           select '/projects/' || a.owner_id from attachments a where a.id = t.row_id)
         when 'maintenance' then '/maintenance/' || t.row_id
         when 'site_pages' then (
           select '/admin/website#page-' || p.slug from site_pages p where p.id = t.row_id)
         when 'shelter_friends' then (
           select coalesce('/contacts/' || sf.contact_id, '/suppliers/' || sf.supplier_id)
             from shelter_friends sf where sf.id = t.row_id)
         when 'recurring_jobs' then '/management/recurring-jobs'
         when 'adoption_updates' then (
           select '/residents/' || u.resident_id || '/adoption-updates' from adoption_updates u where u.id = t.row_id)
         when 'map_rooms' then '/admin/facility-map'
         else null
       end as record_path
  from translations t
  join translatable_fields f on f.table_name = t.table_name and f.column_name = t.column_name
 where t.shelter_id = public.current_shelter_id()
    or (t.shelter_id is null and t.table_name = 'platform_content')
    or public.is_trusted_caller();

revoke insert, update, delete, truncate, references, trigger on private.translation_queue from authenticated, anon;
grant select on private.translation_queue to rls_definer;

-- 2. the wrapper the app reads: 0264's body and owner, unchanged.
create view public.translation_queue as
SELECT id,
    table_name,
    row_id,
    column_name,
    tier,
    source_lang,
    target_lang,
    source_text,
    reviewed_source_text,
    text,
    status,
    engine,
    reviewed_by,
    reviewed_at,
    created_at,
    updated_at,
    record_label,
    record_path
   FROM private.translation_queue
  WHERE (private.has_app_access() AND ( SELECT private.works_with_translations() AS works_with_translations));

alter view public.translation_queue owner to rls_definer;
-- A DROPPED and re-created view takes the default privileges again, which hand every signed-in login insert, update
-- and delete on it (0160). Both views are re-created above, so both say it.
revoke insert, update, delete, truncate, references, trigger on public.translation_queue from authenticated, anon;
grant select on public.translation_queue to authenticated, service_role;

notify pgrst, 'reload schema';
