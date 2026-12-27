-- consumer: src/app/awaiting-documents/page.tsx, src/app/review/page.tsx
-- #bslow t4 + t5. records_awaiting_document called record_file_is_held() once per bill line (3 s on dev), and private.waiting_counts_for()
-- worked the whole list out three times (10 s). Results identical:
--  * public.held_record_keys() returns the caller's unfiled held files once, with record_file_is_held()'s own gate (a card read of bills.all /
--    medical.visits / medical.blood_tests) and own shelter test; the view joins to that set instead of calling a function per line.
--  * waiting_counts_for() reads the awaiting list once (a materialized CTE) for its three counts.
-- Re-runnable. To undo, restore 0605's view and 0591's function body.

create or replace function public.held_record_keys()
  returns table (record_owner_type text, record_owner_id uuid, maintenance_id uuid)
  language sql stable security definer set search_path = public
as $$
  select h.record_owner_type, h.record_owner_id, h.maintenance_id
    from held_files h
   where (has_permission('bills.all', 'read') or has_permission('medical.visits', 'read') or has_permission('medical.blood_tests', 'read'))
     and h.filed_at is null and h.shelter_id = current_shelter_id();
$$;
revoke all on function public.held_record_keys() from public, anon;
grant execute on function public.held_record_keys() to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.held_record_keys() owner to rls_definer;
  end if;
end $$;

drop view if exists public.records_awaiting_document_counts;
drop view if exists public.records_awaiting_document;

create view public.records_awaiting_document
with (security_invoker = on)
as
with today as (select (now() at time zone 'Asia/Bangkok')::date as d),
held as materialized (select * from public.held_record_keys()),
bill_shape as (
  select bl.bill_id,
         bool_or(bl.stock_receipt_id is not null) as has_delivery,
         bool_or(bl.maintenance_id is not null) as has_maintenance
  from public.bill_lines bl
  group by bl.bill_id
)
select b.shelter_id,
       case when s.has_delivery then 'bill_delivery'
            when s.has_maintenance then 'bill_maintenance'
            else 'bill_typed' end as record_type,
       b.id as record_id,
       coalesce(b.bill_date, b.bill_period, (b.created_at at time zone 'Asia/Bangkok')::date) as record_date,
       b.amount,
       null::uuid as resident_id,
       sup.name as subject,
       concat_ws(' ', sup.name, b.note, b.amount::text) as search_text
from public.bills b
left join bill_shape s on s.bill_id = b.id
left join public.suppliers sup on sup.id = b.supplier_id and sup.shelter_id = b.shelter_id
where b.voided_at is null
  and b.no_invoice_reason is null
  and not exists (select 1 from public.attachments a
                  where a.owner_type = 'bill' and a.owner_id = b.id and a.purpose = 'bill')
  and not exists (select 1 from public.bill_lines bl
                  join public.attachments a on a.owner_type = 'clinic_visit' and a.owner_id = bl.clinic_visit_id and a.purpose in ('bill', 'retired_bill')
                  where bl.bill_id = b.id)
  -- a file held while Drive is disconnected, for the visit or the job the bill names (set-based since 0643)
  and not exists (select 1 from public.bill_lines bl
                  where bl.bill_id = b.id
                    and (bl.clinic_visit_id in (select k.record_owner_id from held k where k.record_owner_type = 'clinic_visit')
                      or bl.maintenance_id in (select k.maintenance_id from held k where k.maintenance_id is not null)))
union all
select bt.shelter_id, 'blood_test', bt.id, bt.date, null::numeric, bt.resident_id, r.name,
       concat_ws(' ', r.name, btt.name, bt.results)
from public.blood_tests bt
left join public.residents r on r.id = bt.resident_id
left join public.blood_test_types btt on btt.id = bt.blood_test_type_id
where not exists (select 1 from public.attachments a where a.owner_type = 'blood_test' and a.owner_id = bt.id)
union all
select cv.shelter_id, 'clinic_visit', cv.id, (cv.appointment_date at time zone 'Asia/Bangkok')::date, null::numeric, cv.resident_id, r.name,
       concat_ws(' ', r.name, cv.reason, cv.doctor_name)
from public.clinic_visits cv
left join public.residents r on r.id = cv.resident_id
where (cv.appointment_date at time zone 'Asia/Bangkok')::date < (select d from today)
  and cv.status::text <> 'cancelled'
  and cv.archived_at is null
  and not exists (select 1 from public.attachments a
                  where a.owner_type = 'clinic_visit' and a.owner_id = cv.id and a.purpose in ('report', 'bill', 'retired_bill'))
  and not exists (select 1 from public.bill_lines bl
                  join public.attachments a on a.owner_type = 'bill' and a.owner_id = bl.bill_id and a.purpose = 'bill'
                  join public.bills bb on bb.id = bl.bill_id and bb.voided_at is null
                  where bl.clinic_visit_id = cv.id)
  and cv.id not in (select k.record_owner_id from held k where k.record_owner_type = 'clinic_visit' and k.record_owner_id is not null)
union all
select r.shelter_id, 'resident_photo', r.id, r.intake_date, null::numeric, r.id, r.name,
       concat_ws(' ', r.name, r.resident_code)
from public.residents r
join public.resident_current_state st on st.resident_id = r.id
where r.profile_photo_drive_file_id is null
  and not st.is_deceased
  and st.current_status not in ('Deceased', 'Adopted');

comment on view public.records_awaiting_document is
  'Records saved without their document (0577, #nodoc t38; 0580 leaves out a bill with a declared no-invoice reason; 0643 reads held files once, not per line). Derived from the absence of a file, so it clears itself; blocks nothing. security_invoker: each source table''s own select policy decides every row.';

revoke all on public.records_awaiting_document from anon, authenticated, service_role;
grant select on public.records_awaiting_document to authenticated, service_role;

create view public.records_awaiting_document_counts
with (security_invoker = on)
as
select shelter_id, record_type, count(*)::int as awaiting, min(record_date) as oldest
from public.records_awaiting_document
group by shelter_id, record_type;

revoke all on public.records_awaiting_document_counts from anon, authenticated, service_role;
grant select on public.records_awaiting_document_counts to authenticated, service_role;

notify pgrst, 'reload schema';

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

revoke all on function private.waiting_counts_for(uuid) from public, anon, authenticated;
