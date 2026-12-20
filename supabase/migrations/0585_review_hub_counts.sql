-- consumer: src/app/review/page.tsx, src/lib/review/queues.ts, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts, src/lib/permissions/routes.ts, src/lib/home/tiles.ts
-- #rvhub t2: the review hub. Spec: docs/decisions/2026-12-20-review-hub-shape.md (section 9); built: 2026-12-20-review-hub-built.md.
--   private.waiting_counts_for(p_shelter)  the counts, one row per key, for one shelter. Granted to nobody (#dhlth reads it per shelter).
--   public.waiting_counts()                the hub's one read: the caller's own shelter, only for a login holding hub.waiting.
--   hub.waiting + the card review_hub      the activity and the card ("What is waiting"). Given once to every existing role that is not Admin.
-- Both functions stay owned by postgres ON PURPOSE: a count past RLS is the whole point, and they return a key and a whole number, nothing else.
-- Re-runnable. The card is given to existing roles only the FIRST time (when review_hub has no grant yet), so a re-run never gives it
-- back to a role it was since removed from. A role created later gets it only when somebody assigns it.
-- To undo, in a new file: drop both functions, delete the role_cards, card_features and card_grants rows for review_hub, then the activity.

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

  select count(*) filter (where t.status in ('pending', 'draft')), count(*) filter (where t.status = 'stale')
    into v_missing, v_stale
    from translations t where t.shelter_id = p_shelter and t.table_name <> 'platform_content';
  for l in select * from translatable_labels loop
    select exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = l.table_name and c.column_name = 'shelter_id') into v_has_shelter;
    v_sql := format(
      'select count(*) filter (where nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is null and d.labels ->> ''th'' is null and not %3$L::boolean) as m,
              count(*) filter (where d.labels ->> ''th'' is not null) as p,
              count(*) filter (where nullif(btrim(x.labels -> %2$L ->> ''th''), '''') is not null and s.source_text is distinct from x.%4$I) as s
         from %5$I x
         left join label_sources s on s.table_name = %1$L and s.row_id = x.id::text and s.column_name = %2$L
         left join label_drafts d on d.table_name = %1$L and d.row_id = x.id::text and d.column_name = %2$L
        where nullif(btrim(x.%4$I), '''') is not null %6$s',
      l.table_name, l.column_name, l.optional, l.column_name, l.table_name,
      case when v_has_shelter then format('and (x.shelter_id is null or x.shelter_id = %L::uuid)', p_shelter) else '' end);
    execute v_sql into r;
    v_missing := v_missing + r.m; v_proposed := v_proposed + r.p; v_stale := v_stale + r.s;
  end loop;
  return query values ('translations.missing', v_missing), ('translations.proposed', v_proposed), ('translations.stale', v_stale);
end $fn$;

revoke all on function private.waiting_counts_for(uuid) from public, anon, authenticated;

create or replace function public.waiting_counts()
  returns table (queue text, waiting integer)
  language sql stable security definer set search_path = public
as $fn$
  select w.queue, w.waiting
    from private.waiting_counts_for(current_shelter_id()) w
   where current_shelter_id() is not null
     and coalesce((select has_permission('hub.waiting')), false);
$fn$;
revoke all on function public.waiting_counts() from public, anon;
grant execute on function public.waiting_counts() to authenticated, service_role;

-- The card. Shared catalogue rows: stamp the audit rows with the first shelter for this transaction (0456's note).
select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);

-- First run only: remember whether the card existed, so a re-run never gives it back to a role it was removed from.
create temp table if not exists _rvhub_first_run on commit drop as
  select not exists (select 1 from card_grants where card = 'review_hub') as first_run;

insert into permission_activities (key, kind, area, sort)
values ('hub.waiting', 'yesno', 'operations', 900)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;

insert into card_grants (card, activity, level) values ('review_hub', 'hub.waiting', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'review_hub', cf.feature_id from card_features cf where cf.card = 'bills'
on conflict (card) do update set feature_id = excluded.feature_id;

-- Lutan, 2026-12-20: every existing role gets it. Selected by the is_admin flag and kind, never by a role name. Admin is never given cards.
insert into role_cards (role_id, card, position)
select r.id, 'review_hub', coalesce((select max(rc.position) from role_cards rc where rc.role_id = r.id), 0) + 1
  from roles r
 where r.kind <> 'fixed' and not r.is_admin
   and (select first_run from _rvhub_first_run)
on conflict (role_id, card) do nothing;

select set_config('request.headers', '', true);

notify pgrst, 'reload schema';
