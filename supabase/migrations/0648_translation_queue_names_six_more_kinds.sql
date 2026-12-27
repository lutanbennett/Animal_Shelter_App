-- consumer: src/lib/translations/queries.ts, src/app/management/translations/page.tsx
--
-- #trnam t2. Management -> Translations had no record name and no link for six kinds: enclosures, appeals,
-- donation_channels, fundraising_events, merch_products and shop_links. This adds both to private.translation_queue.
-- src/lib/translations/record-names.test.mjs fails when a kind in translatable_fields has neither.
--
-- Only the two case expressions change: columns, the shelter filter (0522) and the postgres ownership are as they
-- were, and public.translation_queue (rls_definer) is untouched. Re-runnable.
-- To undo, in a new file: re-create the view from 0522.

create or replace view private.translation_queue as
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
         when 'enclosures' then (
           select e.name || coalesce(' (' || z.name || ')', '')
             from enclosures e left join zones z on z.id = e.zone_id where e.id = t.row_id)
         when 'appeals' then (
           select 'Appeal · ' || a.title from appeals a where a.id = t.row_id)
         when 'donation_channels' then (
           select 'Way to give · ' || d.label from donation_channels d where d.id = t.row_id)
         when 'fundraising_events' then (
           select 'Event · ' || ev.title from fundraising_events ev where ev.id = t.row_id)
         when 'merch_products' then (
           select 'Shop product · ' || mp.name from merch_products mp where mp.id = t.row_id)
         when 'shop_links' then (
           select 'Shop link · ' || coalesce(sl.title, c.name, s.name)
             from shop_links sl
             left join shelter_friends sf on sf.id = sl.friend_id
             left join contacts c on c.id = sf.contact_id
             left join suppliers s on s.id = sf.supplier_id
            where sl.id = t.row_id)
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
         when 'enclosures' then '/enclosures/' || t.row_id
         when 'appeals' then '/management/campaigns/' || t.row_id
         when 'donation_channels' then '/admin/website?tab=donate'
         when 'fundraising_events' then '/management/events/' || t.row_id
         when 'merch_products' then '/management/merch-shop'
         when 'shop_links' then '/admin/shop'
         else null
       end as record_path
  from translations t
  join translatable_fields f on f.table_name = t.table_name and f.column_name = t.column_name
 where t.shelter_id = public.current_shelter_id()
    or (t.shelter_id is null and t.table_name = 'platform_content')
    or public.is_trusted_caller();

notify pgrst, 'reload schema';
