-- consumer: worker/translations.mjs
--
-- #lngav t4: website text is translated into the website languages, staff-only text into the app languages.
-- docs/decisions/2026-12-31-translation-by-audience.md.
--   1. translatable_fields.audience: 'website' (a public_* view serves the column), 'app' (only staff see it) or 'both'
--      (the default, so a new field nobody classified is translated into every language either list has).
--   2. translations.dormant: the row's language is switched off for that field's place. The row and its words are KEPT; it
--      is left out of the queue, the review counts and the translator, and comes back when the language is switched on.
--   3. queue_translations() targets the audience's list and never deletes a row for a switched-off language.
--   4. A trigger on shelters recomputes dormant when either list changes.
-- shelters.languages (the union) still decides the source language. platform_content has no shelter and is unchanged.
-- Additive and re-runnable. TO UNDO (new file): restore queue_translations() and translation_targets() from 0499/0490, the view
-- from 0659 and waiting_counts_for() from 0674, then drop the trigger, the two functions and the two columns.

alter table public.translatable_fields add column if not exists audience text not null default 'both';
alter table public.translatable_fields drop constraint if exists translatable_fields_audience_check;
alter table public.translatable_fields add constraint translatable_fields_audience_check check (audience in ('website', 'app', 'both'));
alter table public.translations add column if not exists dormant boolean not null default false;

update public.translatable_fields set audience = 'website'
 where table_name in ('appeals', 'attachments', 'donation_channels', 'fundraising_events', 'group_origins', 'merch_products',
                      'platform_content', 'project_folders', 'residents', 'shelter_friends', 'shop_links', 'site_pages');
update public.translatable_fields set audience = 'app'
 where table_name in ('adoption_updates', 'enclosures', 'maintenance', 'map_rooms', 'recurring_jobs');

-- The languages one field is translated between. No shelter (platform_content) or an unknown one: the deployment pair.
-- security INVOKER, as 0490: it only runs inside functions owned by rls_definer, which reads shelters.
create or replace function private.field_languages(p_table text, p_column text, p_shelter uuid)
returns text[]
language sql
stable
set search_path to 'public'
as $$
  select coalesce(
    (select case (select f.audience from public.translatable_fields f where f.table_name = p_table and f.column_name = p_column)
              when 'website' then s.website_languages
              when 'app' then s.app_languages
              else s.languages
            end
       from public.shelters s where s.id = p_shelter),
    array['en','th']::text[]);
$$;
revoke all on function private.field_languages(text, text, uuid) from public, anon, authenticated;
grant execute on function private.field_languages(text, text, uuid) to rls_definer;

-- 0499's body; what changed: the targets come from the field's own list, and a switched-off language's row is kept.
create or replace function public.queue_translations()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_field record;
  v_new text;
  v_old text;
  v_lang text;
  v_target text;
  v_targets text[];
  v_shelter uuid := case when tg_table_name = 'platform_content' then null
                         else coalesce(nullif(to_jsonb(new) ->> 'shelter_id', '')::uuid, public.current_shelter_id()) end;
begin
  -- not a sentence for a reader: the FAQ's `order` row (a JSON list, 2026-12-04-faq-from-the-console.md) and its `src.*` provenance notes. Never queued.
  if tg_table_name = 'platform_content'
     and (to_jsonb(new) ->> 'key' = 'order' or to_jsonb(new) ->> 'key' like 'src.%') then
    return new;
  end if;

  for v_field in
    select column_name from translatable_fields where table_name = tg_table_name
  loop
    v_new := nullif(btrim(to_jsonb(new) ->> v_field.column_name), '');
    v_old := case when tg_op = 'UPDATE'
                  then nullif(btrim(to_jsonb(old) ->> v_field.column_name), '')
                  else null end;

    if v_new is not distinct from v_old then
      continue;
    end if;

    if v_new is null then
      delete from translations
       where table_name = tg_table_name
         and row_id = new.id
         and column_name = v_field.column_name;
      continue;
    end if;

    v_lang := private.source_language(v_new, v_shelter);
    select coalesce(array_agg(distinct l), '{}'::text[]) into v_targets
      from unnest(private.field_languages(tg_table_name, v_field.column_name, v_shelter)) as l
     where l <> v_lang;

    -- the text is now written in this language, so it needs no translation into it
    delete from translations
     where table_name = tg_table_name
       and row_id = new.id
       and column_name = v_field.column_name
       and target_lang = v_lang;

    -- switched off for this place: keep the words, note that they are out of date, and keep them out of the work
    update translations set
      source_text = v_new,
      source_lang = v_lang,
      status = case when text is null then 'pending'::translation_status else 'stale'::translation_status end,
      dormant = true,
      updated_at = now()
     where table_name = tg_table_name
       and row_id = new.id
       and column_name = v_field.column_name
       and not (target_lang = any (v_targets));

    foreach v_target in array v_targets loop
      insert into translations
        (table_name, row_id, column_name, source_lang, target_lang, source_text, status, shelter_id)
      values
        (tg_table_name, new.id, v_field.column_name, v_lang, v_target, v_new, 'pending', v_shelter)
      on conflict (table_name, row_id, column_name, target_lang) do update set
        source_text = excluded.source_text,
        source_lang = excluded.source_lang,
        status = case
          when translations.text is null then 'pending'::translation_status
          else 'stale'::translation_status
        end,
        dormant = false,
        updated_at = now();
    end loop;
  end loop;

  return new;
end;
$$;
drop function if exists private.translation_targets(text, uuid);

create or replace function public.mark_dormant_translations()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  update translations t
     set dormant = not (t.target_lang = any (private.field_languages(t.table_name, t.column_name, new.id)))
   where t.shelter_id = new.id
     and t.dormant = (t.target_lang = any (private.field_languages(t.table_name, t.column_name, new.id)));
  return null;
end;
$$;
revoke all on function public.mark_dormant_translations() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.mark_dormant_translations() owner to rls_definer;
  end if;
end $$;
drop trigger if exists shelters_mark_dormant_translations on public.shelters;
create trigger shelters_mark_dormant_translations
  after update of languages, app_languages, website_languages on public.shelters
  for each row execute function public.mark_dormant_translations();

-- the rows already there
update public.translations t
   set dormant = true
 where t.shelter_id is not null
   and not (t.target_lang = any (private.field_languages(t.table_name, t.column_name, t.shelter_id)));

-- Management -> Translations: 0659's view, without the dormant rows.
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
         when 'group_origins' then (
           select 'Origin story · ' || go.name from group_origins go where go.id = t.row_id)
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
         when 'group_origins' then '/admin/origins/' || t.row_id
         else null
       end as record_path
  from translations t
  join translatable_fields f on f.table_name = t.table_name and f.column_name = t.column_name
 where (t.shelter_id = public.current_shelter_id()
    or (t.shelter_id is null and t.table_name = 'platform_content')
    or public.is_trusted_caller())
   and not t.dormant;

-- The review hub's counts: 0674's function, without the dormant rows.
create or replace function private.waiting_counts_for(p_shelter uuid)
  returns table (queue text, waiting integer)
  language plpgsql stable security definer set search_path = public
as $fn$
declare
  l record; v_sql text; v_has_shelter boolean;
  v_missing integer := 0; v_proposed integer := 0; v_stale integer := 0; r record;
begin
  return query
  with aw as materialized (select x.record_type, x.record_id from records_awaiting_document x where x.shelter_id = p_shelter)
  select 'photos.residents'::text, (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'resident' and a.approved_at is null and a.private_only_at is null)
  union all select 'photos.who', (select count(*)::int from pending_photos x where x.shelter_id = p_shelter)
  union all select 'photos.events', (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'event' and a.approved_at is null and a.private_only_at is null)
  union all select 'photos.projects', (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'project' and a.approved_at is null and a.private_only_at is null)
  union all select 'photos.origins', (select count(*)::int from attachments a where a.shelter_id = p_shelter and a.owner_type = 'group_origin' and a.approved_at is null and a.private_only_at is null)
  union all select 'website.drafts', (select count(*)::int from website_drafts x where x.shelter_id = p_shelter)
  union all select 'text.review',
      (select count(*)::int from residents x where x.shelter_id = p_shelter and x.text_approval is null and x.is_public_visible)
    + (select count(*)::int from adoption_updates x where x.shelter_id = p_shelter and x.text_approval is null and x.share_publicly)
    + (select count(*)::int from appeals x where x.shelter_id = p_shelter and x.text_approval is null and x.published and x.status <> 'draft')
    + (select count(*)::int from fundraising_events x where x.shelter_id = p_shelter and x.text_approval is null and x.published)
    + (select count(*)::int from project_folders x where x.shelter_id = p_shelter and x.text_approval is null and x.is_public)
    + (select count(*)::int from desexing_drives x where x.shelter_id = p_shelter and x.text_approval is null and x.status in ('open', 'cancelled'))
    + (select count(*)::int from group_origins x where x.shelter_id = p_shelter and x.text_approval is null and x.website_story_public is not null)
  union all select 'medical.triage', (select count(*)::int from medical_inbox x where x.shelter_id = p_shelter and x.filed_at is null and x.set_aside_at is null)
  union all select 'bills.review', (select count(*)::int from bills_inbox x where x.shelter_id = p_shelter and x.bill_id is null and x.rejected_at is null and not x.is_slip)
  union all select 'bills.slips', (select count(*)::int from bills_inbox x where x.shelter_id = p_shelter and x.bill_id is null and x.rejected_at is null and x.is_slip)
  union all select 'bills.no_supplier', (select count(*)::int from bills x where x.shelter_id = p_shelter and x.supplier_id is null and x.no_name_on_receipt = false and x.voided_at is null)
  union all select 'files.held', (select count(*)::int from held_files x where x.shelter_id = p_shelter and x.filed_at is null)
  union all select 'uploads.staged', (select count(*)::int from document_uploads x where x.shelter_id = p_shelter and x.recorded_at is null and x.discarded_at is null)
  union all select 'receipts.not_on_drive', (select count(*)::int from donation_receipts x where x.shelter_id = p_shelter and x.voided_at is null and x.drive_file_id is null)
  union all select 'adoption.news', (select count(*)::int from adoption_update_submissions x where x.shelter_id = p_shelter and x.state in ('new', 'quarantined'))
  -- reports of animals from the public form that nobody has picked up yet (0372: status starts at new)
  union all select 'animals.reports', (select count(*)::int from animal_reports x where x.shelter_id = p_shelter and x.status = 'new')
  union all select 'documents.awaiting', (select count(*)::int from aw)
  union all select 'overlap.bill_no_supplier_and_no_file', (select count(*)::int from bills b where b.shelter_id = p_shelter and b.supplier_id is null and b.no_name_on_receipt = false and b.voided_at is null
       and exists (select 1 from aw a where a.record_id = b.id and a.record_type in ('bill_typed', 'bill_delivery', 'bill_maintenance')))
  union all select 'overlap.profile_photo_and_photo_waiting', (select count(*)::int from aw a where a.record_type = 'resident_photo'
       and exists (select 1 from attachments t where t.shelter_id = p_shelter and t.owner_type = 'resident' and t.owner_id = a.record_id and t.approved_at is null and t.private_only_at is null));

  -- Prose: pending = missing; draft (machine wrote it, nobody read it) = proposed, as the page counts it.
  select count(*) filter (where t.status = 'pending'), count(*) filter (where t.status = 'draft'), count(*) filter (where t.status = 'stale')
    into v_missing, v_proposed, v_stale
    from translations t where t.shelter_id = p_shelter and t.table_name <> 'platform_content' and not t.dormant;
  for l in select * from translatable_labels loop
    select exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = l.table_name and c.column_name = 'shelter_id') into v_has_shelter;
    v_sql := format(
      'select count(*) filter (where nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is null and d.labels ->> ''th'' is null and not %3$L::boolean) as m,
              count(*) filter (where d.labels ->> ''th'' is not null) as p,
              count(*) filter (where nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is not null and s.source_text is distinct from x.%4$I) as s
         from %5$I x
         left join label_sources s on s.table_name = %1$L and s.row_id = x.id::text and s.column_name = %2$L %7$s
         left join label_drafts d on d.table_name = %1$L and d.row_id = x.id::text and d.column_name = %2$L %8$s
        where nullif(btrim(x.%4$I), '''') is not null %6$s',
      l.table_name, l.column_name, l.optional, l.column_name, l.table_name,
      case when v_has_shelter then format('and (x.shelter_id is null or x.shelter_id = %L::uuid)', p_shelter) else '' end,
      case when v_has_shelter then ' and s.shelter_id is not distinct from x.shelter_id' else '' end,
      case when v_has_shelter then ' and d.shelter_id is not distinct from x.shelter_id' else '' end);
    execute v_sql into r;
    v_missing := v_missing + r.m; v_proposed := v_proposed + r.p; v_stale := v_stale + r.s;
  end loop;
  return query values ('translations.missing', v_missing), ('translations.proposed', v_proposed), ('translations.stale', v_stale);
end $fn$;
revoke all on function private.waiting_counts_for(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
