-- Harness for #onelk t3 (0671). DEV ONLY, all rolled back. Proves: animals.reports counts only this shelter's reports with status new;
-- a login holding only hub.waiting reads the number but no report row; a login with no card gets no rows.
begin;
-- consumer: src/app/review/page.tsx, src/lib/review/queues.ts
--
-- #onelk t3: Animal reports join What is waiting. private.waiting_counts_for() is 0659's body plus one key, animals.reports:
-- reports with status new (nobody has picked them up). The door is unchanged: public.waiting_counts() asks has_permission('hub.waiting'),
-- and the queue's own page and policies ask animal_report.manage. No new card, table or policy.
-- Re-runnable. TO UNDO: restore the function body from 0659.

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


do $h$
declare
  a uuid; b uuid; u_hub uuid := gen_random_uuid(); u_none uuid := gen_random_uuid(); r_hub uuid; before int; after int; got int; seen int; none_rows int;
begin
  select id into a from shelters where key = 'lanna';
  select id into b from shelters where key = 'test-shelter-2';
  select waiting into before from private.waiting_counts_for(a) where queue = 'animals.reports';
  insert into animal_reports (kind, description, location, reporter_phone, status, shelter_id) values
    ('stray', 'h', 'h', '0', 'new', a), ('lost', 'h', 'h', '0', 'new', a),
    ('stray', 'h', 'h', '0', 'in_progress', a), ('stray', 'h', 'h', '0', 'resolved', a), ('stray', 'h', 'h', '0', 'dismissed', a),
    ('stray', 'h', 'h', '0', 'new', b);
  select waiting into after from private.waiting_counts_for(a) where queue = 'animals.reports';
  if before is null or after - before <> 2 then raise exception 'HARNESS FAIL count before % after %, wanted +2', before, after; end if;
  insert into auth.users (id, email) values (u_hub, 'h-onelk-hub@example.invalid'), (u_none, 'h-onelk-none@example.invalid');
  insert into roles (key, name, kind, shelter_id) values ('h_onelk_hub', 'h', 'custom', a) returning id into r_hub;
  insert into role_permissions (role_id, activity, level, shelter_id) values (r_hub, 'hub.waiting', 2, a);
  insert into user_roles (user_id, role_id, shelter_id) values (u_hub, r_hub, a);
  perform set_config('request.jwt.claims', json_build_object('sub', u_hub, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  set local role authenticated;
  select waiting into got from public.waiting_counts() where queue = 'animals.reports';
  select count(*) into seen from animal_reports;
  perform set_config('request.jwt.claims', json_build_object('sub', u_none, 'role', 'authenticated')::text, true);
  select count(*) into none_rows from public.waiting_counts();
  reset role;
  if got is distinct from after then raise exception 'HARNESS FAIL hub login saw %, wanted %', got, after; end if;
  if seen <> 0 then raise exception 'HARNESS FAIL hub card alone read % report rows', seen; end if;
  if none_rows <> 0 then raise exception 'HARNESS FAIL no-card login got % rows', none_rows; end if;
  raise exception 'HARNESS OK animals.reports: before %, after %, hub login %, rows readable %, no-card rows %', before, after, got, seen, none_rows;
end $h$;
rollback;
