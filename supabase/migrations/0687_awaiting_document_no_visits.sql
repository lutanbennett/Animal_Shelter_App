-- consumer: src/app/awaiting-documents/page.tsx, src/app/review/page.tsx
-- #vwait. A clinic visit's appointment notes are optional (Lutan, 2027-01-01), so a visit with no file is not waiting for anything.
-- The view of 0643 without its clinic visit branch; bills, blood tests and residents without a photo are word for word the same.
-- records_awaiting_document_counts and private.waiting_counts_for() read this view, so their numbers follow.
-- Re-runnable. To undo, run 0643's create view again.

create or replace view public.records_awaiting_document
with (security_invoker = on)
as
with held as materialized (select * from public.held_record_keys()),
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
select r.shelter_id, 'resident_photo', r.id, r.intake_date, null::numeric, r.id, r.name,
       concat_ws(' ', r.name, r.resident_code)
from public.residents r
join public.resident_current_state st on st.resident_id = r.id
where r.profile_photo_drive_file_id is null
  and not st.is_deceased
  and st.current_status not in ('Deceased', 'Adopted');

comment on view public.records_awaiting_document is
  'Records saved without their document (0577, #nodoc t38; 0580 leaves out a bill with a declared no-invoice reason; 0643 reads held files once, not per line; 0687 leaves out clinic visits, whose notes are optional). Derived from the absence of a file, so it clears itself; blocks nothing. security_invoker: each source table''s own select policy decides every row.';

revoke all on public.records_awaiting_document from anon, authenticated, service_role;
grant select on public.records_awaiting_document to authenticated, service_role;

notify pgrst, 'reload schema';
