-- consumer: src/app/adopt/[id]/origin/page.tsx, src/app/adopt/[id]/page.tsx, src/app/photos/approve/page.tsx, src/app/admin/origins/[id]/page.tsx, src/app/review/page.tsx
--
-- #ostry t7: an origin's approved photos and videos on the website. docs/decisions/2026-12-31-origin-media-website.md.
--   1. Origin media is born UNAPPROVED, as resident and event photos are. Until now attachments_approval_stamp (0346) approved it on
--      save, because nothing public read it; publishing on approved_at would have published every private rescue picture already filed.
--   2. So the origin media already filed goes back to waiting, ONCE (only while the public view does not exist yet, so a re-run never
--      takes back an approval somebody gave).
--   3. photos.approve may see, answer and remove origin media, as it may project and event photos (the approval queue).
--   4. waiting_counts_for() counts it as photos.origins.
--   5. public_origin_media: approved origin media for each listed animal from that origin; added to public_drive_files() so the
--      proxy serves it signed out. No origin name, date or story.
-- No card added, no role named. Re-runnable. TO UNDO: restore public_drive_files() from 0662, drop the view, restore
-- attachments_approval_stamp() from 0346, the policies from 0664/0609 and waiting_counts_for() from 0671.

create or replace function attachments_approval_stamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.private_only_at := null;
    new.private_only_by := null;
    -- 0217's approve-on-save for a script, a publisher and an approver is gone (0346). Only files that are not website photos stay approved.
    if (new.owner_type::text not in ('resident', 'event', 'group_origin')
        and not (new.owner_type::text = 'project' and coalesce(new.file_name, '') ~* '\.(jpe?g|png|webp|heic|heif|gif)$'))
       or lower(btrim(coalesce(new.sub_folder, ''))) = 'medical' then
      new.approved_at := now();
      new.approved_by := auth.uid();
    else
      new.approved_at := null;
      new.approved_by := null;
    end if;
    return new;
  end if;

  if new.approved_at is distinct from old.approved_at or new.approved_by is distinct from old.approved_by
     or new.private_only_at is distinct from old.private_only_at or new.private_only_by is distinct from old.private_only_by then
    if auth.uid() is not null and not coalesce((select can_approve_photos()), false) then
      raise exception 'You do not have permission to approve a photo';
    end if;

    if new.approved_at is not null and new.private_only_at is not null then
      raise exception 'A photo is either Public ok or Private only, not both';
    end if;

    if new.private_only_at is not null and old.private_only_at is null then
      new.private_only_at := now();
      new.private_only_by := auth.uid();
      new.approved_at := null;
      new.approved_by := null;
    elsif new.approved_at is not null and old.approved_at is null then
      new.approved_at := now();
      new.approved_by := auth.uid();
      new.private_only_at := null;
      new.private_only_by := null;
    else
      if new.approved_at is null then new.approved_by := null;
      else new.approved_at := old.approved_at; new.approved_by := old.approved_by; end if;
      if new.private_only_at is null then new.private_only_by := null;
      else new.private_only_at := old.private_only_at; new.private_only_by := old.private_only_by; end if;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function attachments_approval_stamp() from public, anon, authenticated;

-- Once only, and before the view exists. approved_by follows approved_at; approval is generated from it.
do $$ begin
  if to_regclass('public.public_origin_media') is null then
    update attachments set approved_at = null, approved_by = null where owner_type::text = 'group_origin' and approved_at is not null;
  end if;
end $$;

drop policy if exists attachments_select_perm on public.attachments;
create policy attachments_select_perm on public.attachments for select to authenticated
  using (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id)
      when 'resident' then case when lower(btrim(coalesce(sub_folder, ''), E' \t\r\n\f\u000b')) = 'medical'
             then (select has_permission('photos.resident_medical', 'read')) else (select has_permission('resident.record', 'read')) end
      when 'blood_test' then (select has_permission('medical.blood_tests', 'read'))
      when 'procedure' then (select has_permission('medical.procedures', 'read'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or has_permission('photos.approve')))
      when 'event' then (select (has_permission('events.run') or has_permission('photos.approve')))
      when 'group_origin' then (select (has_permission('reference.origins', 'read') or has_permission('photos.approve')))
      when 'clinic_visit' then (select bill_owner_can('clinic_visit', false))
      when 'bill' then (select bill_owner_can('bill', false)) or (purpose = 'bill' and owner_id in (select public.openable_visit_bill_ids()))
      else (select bill_owner_can(owner_type, false))
    end
  );

drop policy if exists attachments_update_perm on public.attachments;
create policy attachments_update_perm on public.attachments for update to authenticated
  using (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id) and public.bill_card_open(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'group_origin' then (select (has_permission('reference.origins') or can_approve_photos()))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  )
  with check (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'group_origin' then (select (has_permission('reference.origins') or can_approve_photos()))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  );

drop policy if exists attachments_delete_perm on public.attachments;
create policy attachments_delete_perm on public.attachments for delete to authenticated
  using (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id) and public.bill_card_open(owner_id)
      when 'resident' then (select has_permission('photos.resident_manage'))
      when 'blood_test' then (select has_permission('medical.blood_tests'))
      when 'procedure' then (select has_permission('medical.procedures'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or can_approve_photos()))
      when 'event' then (select (has_permission('events.run') or can_approve_photos()))
      when 'group_origin' then (select (has_permission('reference.origins') or can_approve_photos()))
      when 'clinic_visit' then (select bill_owner_can(owner_type, true))
      else (select bill_owner_can(owner_type, true))
    end
  );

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
revoke all on function private.waiting_counts_for(uuid) from public, anon, authenticated;

create or replace view public.public_origin_media as
select r.id as resident_id, a.drive_file_id, a.media_kind, a.uploaded_at
  from residents r
  join group_origins o on o.id = r.group_origin_id and o.shelter_id = r.shelter_id
  join attachments a on a.owner_id = o.id and a.shelter_id = o.shelter_id and a.owner_type::text = 'group_origin'
 where r.id in (select on_website.resident_id from private.on_website)
   and coalesce((select s.current_status from private.resident_current_state s where s.resident_id = r.id), 'Resident')
       <> all (array['Deceased', 'Adopted'])
   and a.approved_at is not null
   and lower(btrim(coalesce(a.sub_folder, ''))) <> 'medical';
alter view public.public_origin_media owner to rls_definer;
revoke all on public.public_origin_media from public, anon, authenticated, service_role;
grant select on public.public_origin_media to anon, authenticated, service_role;

create or replace function public_drive_files(p_drive_file_ids text[])
returns setof text
language sql
stable
security invoker
set search_path = public
as $$
    select hero_drive_file_id from public_site_content where hero_drive_file_id = any(p_drive_file_ids)
    union all
    select donate_photo_drive_file_id from public_site_content where donate_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select foster_photo_drive_file_id from public_site_content where foster_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select volunteer_photo_drive_file_id from public_site_content where volunteer_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select about_photo_drive_file_id from public_site_content where about_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select logo_drive_file_id from public_site_content where logo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_site_content_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select logo_drive_file_id from public_shelter_friends where logo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_resident_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_project_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select cover_drive_file_id from public_projects where cover_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_resident_profiles where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_recent_adoptions where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select profile_photo_drive_file_id from public_resident_cards where profile_photo_drive_file_id = any(p_drive_file_ids)
    union all
    select qr_drive_file_id from public_donation_channels where qr_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_appeal_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_adoption_updates where drive_file_id = any(p_drive_file_ids)
    union all
    select photo_drive_file_id from public_shop_links where photo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_fundraising_event_photos where drive_file_id = any(p_drive_file_ids)
    union all
    select photo_drive_file_id from public_merch_products where photo_drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_platform_content where drive_file_id = any(p_drive_file_ids)
    union all
    select drive_file_id from public_origin_media where drive_file_id = any(p_drive_file_ids);
$$;

revoke all on function public_drive_files(text[]) from public, anon;
grant execute on function public_drive_files(text[]) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
