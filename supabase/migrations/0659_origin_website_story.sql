-- consumer: src/app/admin/origins/[id]/page.tsx, src/app/admin/origins/actions.ts, src/app/adopt/[id]/page.tsx, src/app/adopt/origin/[id]/page.tsx, src/app/text/approve/actions.ts
--
-- #ostry t6: each origin chooses what the website shows of its story. docs/decisions/2026-12-29-origin-website-story.md.
--   1. group_origins.website_story: 'none' (the default, and every existing origin), 'same' (the one story, no second copy) or
--      'separate' (website_story_text). Switching away from 'separate' leaves website_story_text alone.
--   2. website_story_public: generated, the words the website would show. Only this column is translated, so a private story is never
--      queued for translation.
--   3. text_approval as on the other public text (0343/0345/0346): default NULL, answered through text_review_queue()/set_text_approval(),
--      reset when the words the website would show change.
--   4. public_origin_stories: the approved public story, one row per listed resident. It exposes no name, date or private story.
-- No new card and no new policy: the choice is saved under reference.origins (0609), the answer under text.approve (0345).
-- Re-runnable. TO UNDO: drop the view, restore the four functions/view above from 0600, 0345, 0643 and 0648, delete the
-- translatable_fields row, drop the triggers and the columns.

alter table public.group_origins
  add column if not exists website_story text not null default 'none',
  add column if not exists website_story_text text,
  add column if not exists text_approval text,
  add column if not exists text_approval_by uuid references auth.users (id) on delete set null,
  add column if not exists text_approval_at timestamptz;
alter table public.group_origins add column if not exists website_story_public text generated always as (
  case website_story when 'same' then nullif(btrim(notes), '') when 'separate' then nullif(btrim(website_story_text), '') end
) stored;
alter table public.group_origins drop constraint if exists group_origins_website_story_check;
alter table public.group_origins add constraint group_origins_website_story_check check (website_story in ('none', 'same', 'separate'));
alter table public.group_origins drop constraint if exists group_origins_text_approval_check;
alter table public.group_origins add constraint group_origins_text_approval_check check (text_approval is null or text_approval in ('public_ok', 'private_only'));
comment on column public.group_origins.website_story is 'What the website shows of the story (0659): none, same (notes) or separate (website_story_text).';

-- ---------------------------------------------------------------------------
-- The approval stamp: 0600's body plus the origin's arm
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.text_approval_stamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_cols text[];
  v_col text;
  v_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    -- the INSERT guard: naming a state at all needs text.approve (omitting the column gives NULL and passes)
    if new.text_approval is not null and auth.uid() is not null
       and not coalesce((select has_permission('text.approve')), false) then
      raise exception 'You do not have permission to approve public text';
    end if;
    new.text_approval_by := case when new.text_approval is null then null else auth.uid() end;
    new.text_approval_at := case when new.text_approval is null then null else now() end;
    return new;
  end if;

  if new.text_approval is distinct from old.text_approval then
    if new.text_approval is not null and auth.uid() is not null
       and not coalesce((select has_permission('text.approve')), false) then
      raise exception 'You do not have permission to approve public text';
    end if;
    new.text_approval_by := case when new.text_approval is null then null else auth.uid() end;
    new.text_approval_at := case when new.text_approval is null then null else now() end;
    return new;
  end if;

  v_cols := case tg_table_name
    when 'residents' then array['bio','temperament_notes','past_story_notes','hook_line','ideal_home','good_with_dogs','good_with_cats','good_with_children','energy_level','labels']
    when 'adoption_updates' then array['public_story','public_first_name']
    when 'appeals' then array['title','what_is_wrong','treatment_needed','cost_covers','outcome_note','social_links']
    when 'fundraising_events' then array['title','summary','description','location','social_links']
    when 'project_folders' then array['name','labels','summary','location']
    when 'desexing_drives' then array['title','venue','venue_address','description','price_note','eligibility_note']
    else array[]::text[]
  end;
  -- an origin's public text depends on the choice (0659): compare what the website would show, not the columns,
  -- so editing a private story leaves the approval alone. The generated column is not filled yet in a BEFORE trigger.
  if tg_table_name = 'group_origins' then
    v_changed := (case old.website_story when 'same' then nullif(btrim(old.notes), '') when 'separate' then nullif(btrim(old.website_story_text), '') end)
      is distinct from (case new.website_story when 'same' then nullif(btrim(new.notes), '') when 'separate' then nullif(btrim(new.website_story_text), '') end);
  end if;
  foreach v_col in array v_cols loop
    if to_jsonb(new) -> v_col is distinct from to_jsonb(old) -> v_col then v_changed := true; exit; end if;
  end loop;

  if v_changed and old.text_approval is not null then
    new.text_approval := null;
    new.text_approval_by := null;
    new.text_approval_at := null;
  else
    new.text_approval_by := old.text_approval_by;
    new.text_approval_at := old.text_approval_at;
  end if;
  return new;
end $function$;

drop trigger if exists group_origins_text_approval_stamp on public.group_origins;
create trigger group_origins_text_approval_stamp before insert or update on public.group_origins for each row execute function text_approval_stamp();

-- ---------------------------------------------------------------------------
-- Translation, the same path as other public prose
-- ---------------------------------------------------------------------------
insert into translatable_fields (table_name, column_name, tier)
select 'group_origins', 'website_story_public', f.tier from translatable_fields f
 where f.table_name = 'residents' and f.column_name = 'past_story_notes'
on conflict do nothing;
drop trigger if exists group_origins_queue_translations on public.group_origins;
create trigger group_origins_queue_translations after insert or update on public.group_origins
  for each row execute function queue_translations();
drop trigger if exists group_origins_drop_translations on public.group_origins;
create trigger group_origins_drop_translations after delete on public.group_origins
  for each row execute function drop_translations();

-- ---------------------------------------------------------------------------
-- The approval queue (0600), the answer (0345) and the review hub's count (0643), each with origins added
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.text_review_queue()
 RETURNS TABLE(kind text, id uuid, label text, fields jsonb, changed_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not coalesce((select has_permission('text.approve')), false) then
    raise exception 'You do not have permission to approve public text';
  end if;
  return query
  select * from (
    select 'resident'::text, r.id, r.name::text,
           jsonb_strip_nulls(jsonb_build_object('bio', r.bio, 'temperament_notes', r.temperament_notes, 'past_story_notes', r.past_story_notes,
             'hook_line', r.hook_line, 'ideal_home', r.ideal_home, 'good_with_dogs', r.good_with_dogs, 'good_with_cats', r.good_with_cats,
             'good_with_children', r.good_with_children, 'energy_level', r.energy_level, 'breed_th', r.labels -> 'breed' ->> 'th', 'colour_th', r.labels -> 'colour' ->> 'th')),
           r.created_at
      from residents r where r.text_approval is null and r.is_public_visible
    union all
    select 'adoption_update', u.id, coalesce(nullif(u.public_first_name, ''), r.name)::text,
           jsonb_strip_nulls(jsonb_build_object('public_story', u.public_story, 'public_first_name', u.public_first_name)), u.created_at
      from adoption_updates u join residents r on r.id = u.resident_id where u.text_approval is null and u.share_publicly
    union all
    select 'appeal', a.id, a.title::text,
           jsonb_strip_nulls(jsonb_build_object('title', a.title, 'what_is_wrong', a.what_is_wrong, 'treatment_needed', a.treatment_needed,
             'cost_covers', a.cost_covers, 'outcome_note', a.outcome_note, 'social_links', a.social_links)), coalesce(a.updated_at, a.created_at)
      from appeals a where a.text_approval is null and a.published and a.status <> 'draft'
    union all
    select 'event', e.id, e.title::text,
           jsonb_strip_nulls(jsonb_build_object('title', e.title, 'summary', e.summary, 'description', e.description, 'location', e.location,
             'social_links', e.social_links)), coalesce(e.updated_at, e.created_at)
      from fundraising_events e where e.text_approval is null and e.published
    union all
    select 'project', f.id, f.name::text,
           jsonb_strip_nulls(jsonb_build_object('name', f.name, 'name_th', f.labels -> 'name' ->> 'th', 'summary', f.summary, 'location', f.location)),
           coalesce(f.updated_at, f.created_at)
      from project_folders f where f.text_approval is null and f.is_public
    union all
    select 'drive', d.id, d.title::text,
           jsonb_strip_nulls(jsonb_build_object('title', d.title, 'venue', d.venue, 'venue_address', d.venue_address, 'description', d.description,
             'price_note', d.price_note, 'eligibility_note', d.eligibility_note)), coalesce(d.updated_at, d.created_at)
      from desexing_drives d where d.text_approval is null and d.status in ('open', 'cancelled')
    union all
    select 'origin', o.id, o.name::text, jsonb_build_object('website_story', o.website_story_public), o.created_at
      from group_origins o where o.text_approval is null and o.website_story_public is not null
       and (o.shelter_id = current_shelter_id() or is_trusted_caller())
  ) q(kind, id, label, fields, changed_at)
  order by 5 desc nulls last;
end $function$;

create or replace function set_text_approval(p_kind text, p_id uuid, p_state text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare n int;
begin
  if not coalesce((select has_permission('text.approve')), false) then
    raise exception 'You do not have permission to approve public text';
  end if;
  if p_state is null or p_state not in ('public_ok', 'private_only') then
    raise exception 'The answer must be public_ok or private_only';
  end if;
  if p_kind = 'resident' then update residents set text_approval = p_state where id = p_id;
  elsif p_kind = 'adoption_update' then update adoption_updates set text_approval = p_state where id = p_id;
  elsif p_kind = 'appeal' then update appeals set text_approval = p_state where id = p_id;
  elsif p_kind = 'event' then update fundraising_events set text_approval = p_state where id = p_id;
  elsif p_kind = 'project' then update project_folders set text_approval = p_state where id = p_id;
  elsif p_kind = 'drive' then update desexing_drives set text_approval = p_state where id = p_id;
  elsif p_kind = 'origin' then update group_origins set text_approval = p_state where id = p_id;
  else raise exception 'Unknown kind of text: %', p_kind;
  end if;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'That text no longer exists'; end if;
end $$;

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
  union all select 'documents.awaiting', (select count(*)::int from aw)
  union all select 'overlap.bill_no_supplier_and_no_file', (select count(*)::int from bills b where b.shelter_id = p_shelter and b.supplier_id is null and b.no_name_on_receipt = false and b.voided_at is null
       and exists (select 1 from aw a where a.record_id = b.id and a.record_type in ('bill_typed', 'bill_delivery', 'bill_maintenance')))
  union all select 'overlap.profile_photo_and_photo_waiting', (select count(*)::int from aw a where a.record_type = 'resident_photo'
       and exists (select 1 from attachments t where t.shelter_id = p_shelter and t.owner_type = 'resident' and t.owner_id = a.record_id and t.approved_at is null and t.private_only_at is null));

  -- Prose: pending = missing; draft (machine wrote it, nobody read it) = proposed, as the page counts it.
  select count(*) filter (where t.status = 'pending'), count(*) filter (where t.status = 'draft'), count(*) filter (where t.status = 'stale')
    into v_missing, v_proposed, v_stale
    from translations t where t.shelter_id = p_shelter and t.table_name <> 'platform_content';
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
-- ---------------------------------------------------------------------------
-- Translations page: name and link (0648's view plus one arm each)
-- ---------------------------------------------------------------------------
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
 where t.shelter_id = public.current_shelter_id()
    or (t.shelter_id is null and t.table_name = 'platform_content')
    or public.is_trusted_caller();

-- ---------------------------------------------------------------------------
-- The public view: the resident gate of public_resident_profiles, plus an approved public story
-- ---------------------------------------------------------------------------
drop view if exists public.public_origin_stories;
create view public.public_origin_stories as
select r.id as resident_id, o.id as origin_id, o.website_story_public as story,
       private.approved_translations('group_origins'::text, o.id) as translations
  from residents r
  join group_origins o on o.id = r.group_origin_id and o.shelter_id = r.shelter_id
 where r.id in (select on_website.resident_id from private.on_website)
   and r.text_approval = 'public_ok'
   and coalesce((select s.current_status from private.resident_current_state s where s.resident_id = r.id), 'Resident')
       <> all (array['Deceased', 'Adopted'])
   and o.text_approval = 'public_ok'
   and o.website_story_public is not null;
alter view public.public_origin_stories owner to rls_definer;
revoke all on public.public_origin_stories from public, anon, authenticated, service_role;
grant select on public.public_origin_stories to anon, authenticated, service_role;

notify pgrst, 'reload schema';
