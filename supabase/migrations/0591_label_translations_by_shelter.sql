-- consumer: src/lib/translations/labels.ts, src/app/management/translations/page.tsx, src/app/review/page.tsx
--
-- #lblsh t2/t6/t7. label_translations() read every shelter's rows (it is owned by postgres, so no policy ran inside it).
-- Now, for each registered table that has a shelter_id, a row shows only if it has no shelter, is this shelter's, or the caller is trusted
-- (the timer). label_sources and label_drafts are joined on the shelter as well: site_content ids repeat across shelters, so a join by
-- row id alone paired one shelter's row with another's source and draft and over-counted. features has no shelter_id and stays unfiltered.
-- The owner (postgres) and grants are unchanged: create or replace keeps the owner. label_translations_for(text) (0512) is dropped:
-- nothing calls it and it fails for every caller.
-- private.waiting_counts_for() gets the same shelter join, counts a prose "draft" as proposed (a person can approve it), counts a label as
-- proposed only when it has no live Thai (as the page does), and so agrees with the page for missing, proposed and stale.
-- To undo, in a new file: re-create both functions from 0509 and 0585.

drop function if exists public.label_translations_for(text);

create or replace function public.label_translations()
returns table (
  table_name text, row_id text, column_name text, th_column text, label_group text, optional boolean,
  source_text text, text_th text, seen_source_text text, status text, draft_text_th text, draft_source_text text,
  draft_proposed_at timestamptz, draft_proposed_by uuid, draft_proposed_by_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  l record; v_has_shelter boolean; v_scope text; v_join text;
begin
  if not ((select has_permission('translations.view')) or (select has_permission('translations.manage', 'read'))) then
    return;
  end if;

  for l in select * from translatable_labels order by translatable_labels.label_group,
                                                   translatable_labels.table_name loop
    select exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = l.table_name and c.column_name = 'shelter_id') into v_has_shelter;
    v_scope := case when v_has_shelter then ' and (x.shelter_id is null or x.shelter_id = public.current_shelter_id() or public.is_trusted_caller())' else '' end;
    v_join := case when v_has_shelter then ' and s.shelter_id is not distinct from x.shelter_id' else '' end;
    return query execute format(
      'select %1$L::text, x.id::text, %2$L::text, %3$L::text, %4$L::text, %5$L::boolean,
              x.%6$I::text, nullif(btrim(x.labels -> %2$L ->> ''th''), '''')::text, s.source_text,
              case
                when nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is null then
                  case when (d.labels ->> ''th'') is not null then ''proposed''
                       when %5$L::boolean then ''as_typed''
                       else ''missing'' end
                when s.source_text is distinct from x.%6$I then ''stale''
                else ''current''
              end,
              (d.labels ->> ''th'')::text, d.source_text, d.proposed_at, d.proposed_by,
              case when d.proposed_by is null then null else (select coalesce(nullif(u.raw_user_meta_data ->> ''full_name'', ''''), nullif(u.raw_user_meta_data ->> ''name'', ''''), nullif(split_part(u.email, ''@'', 1), ''''))::text from auth.users u where u.id = d.proposed_by) end
         from %7$I x
         left join label_sources s
           on s.table_name = %1$L and s.row_id = x.id::text and s.column_name = %2$L %8$s
         left join label_drafts d
           on d.table_name = %1$L and d.row_id = x.id::text and d.column_name = %2$L %9$s
        where nullif(btrim(x.%6$I), '''') is not null %10$s',
      l.table_name, l.column_name, l.th_column, l.label_group, l.optional,
      l.column_name, l.table_name, v_join, replace(v_join, 's.', 'd.'), v_scope);
  end loop;
end;
$$;
comment on function label_translations() is
  'Every label in translatable_labels with its English, its live Thai (labels, 0509), any proposal waiting on it, and missing / as_typed / stale / current / proposed. Only this shelter''s rows and shelter-less ones (0591; a trusted caller sees all). For translations.view or translations.manage Read, and empty for anyone else.';
revoke all on function label_translations() from public, anon;
grant execute on function label_translations() to authenticated, service_role;

create or replace function private.waiting_counts_for(p_shelter uuid)
  returns table (queue text, waiting integer)
  language plpgsql stable security definer set search_path = public
as $fn$
declare
  l record; v_sql text; v_has_shelter boolean;
  v_missing integer := 0; v_proposed integer := 0; v_stale integer := 0; r record;
begin
  return query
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
  union all select 'medical.triage', (select count(*)::int from medical_inbox x where x.shelter_id = p_shelter and x.filed_at is null and x.set_aside_at is null)
  union all select 'bills.review', (select count(*)::int from bills_inbox x where x.shelter_id = p_shelter and x.bill_id is null and x.rejected_at is null and not x.is_slip)
  union all select 'bills.slips', (select count(*)::int from bills_inbox x where x.shelter_id = p_shelter and x.bill_id is null and x.rejected_at is null and x.is_slip)
  union all select 'bills.no_supplier', (select count(*)::int from bills x where x.shelter_id = p_shelter and x.supplier_id is null and x.no_name_on_receipt = false and x.voided_at is null)
  union all select 'files.held', (select count(*)::int from held_files x where x.shelter_id = p_shelter and x.filed_at is null)
  union all select 'uploads.staged', (select count(*)::int from document_uploads x where x.shelter_id = p_shelter and x.recorded_at is null and x.discarded_at is null)
  union all select 'receipts.not_on_drive', (select count(*)::int from donation_receipts x where x.shelter_id = p_shelter and x.voided_at is null and x.drive_file_id is null)
  union all select 'adoption.news', (select count(*)::int from adoption_update_submissions x where x.shelter_id = p_shelter and x.state in ('new', 'quarantined'))
  union all select 'documents.awaiting', (select count(*)::int from records_awaiting_document x where x.shelter_id = p_shelter)
  union all select 'overlap.bill_no_supplier_and_no_file', (select count(*)::int from bills b where b.shelter_id = p_shelter and b.supplier_id is null and b.no_name_on_receipt = false and b.voided_at is null
       and exists (select 1 from records_awaiting_document a where a.shelter_id = p_shelter and a.record_id = b.id and a.record_type in ('bill_typed', 'bill_delivery', 'bill_maintenance')))
  union all select 'overlap.profile_photo_and_photo_waiting', (select count(*)::int from records_awaiting_document a where a.shelter_id = p_shelter and a.record_type = 'resident_photo'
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
