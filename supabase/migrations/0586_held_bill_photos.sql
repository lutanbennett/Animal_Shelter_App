-- consumer: src/lib/holding/drain-held.ts, src/lib/holding/email-holding.ts, src/lib/holding/app-holding.ts, src/app/api/bills/[kind]/[id]/route.ts, src/app/bills/page.tsx
--
-- #hldrs t4. A held file may now be the photo of a BILL or of a WAITING BILL CARD (held type 'bill', 'bill_inbox'; the same words as attachments.owner_type),
-- beside the five record types of 0578. The delivery forms save first and then file the photo on the bill or the card the save made; with Drive
-- disconnected that photo is now kept and filed on that same one, never on a card of its own.
-- record_files_waiting(): each new type asks what the route asks to READ that owner (bill_owner_can(.., false), 0530): 'bill' asks bills.all, or
-- reports.expenses at read; 'bill_inbox' asks the bills inbox (bills.record or bills.all, can_use_bills_inbox()) or stock.delivery.
-- record_file_is_held() (0577/0578): a bill with a held photo is no longer shown as awaiting its document, so records_awaiting_document restates
-- its bill branch with one more test. A held photo of a waiting card is not asked of the view (a card is not a record in it).
-- record_file_is_held() also admits reports.expenses at read, because a login that reads a bill through it must not see it chased.
-- Re-runnable. TO UNDO, in a new file: restore 0578's check, 0578's two function bodies and 0580's view.

alter table public.held_files drop constraint if exists held_files_record_owner_known;
alter table public.held_files add constraint held_files_record_owner_known check (
  record_owner_type is null or record_owner_type in ('clinic_visit', 'blood_test', 'procedure', 'maintenance_job', 'resident_photo', 'bill', 'bill_inbox'));
alter table public.held_files drop constraint if exists held_files_record_extras;
alter table public.held_files add constraint held_files_record_extras check (
  (record_folder is null or (record_owner_type = 'resident_photo' and length(record_folder) <= 40))
  and (record_phase is null or (record_owner_type = 'maintenance_job' and record_phase in ('before', 'after')))
  and (not record_profile or record_owner_type = 'resident_photo')
  and (record_owner_type is distinct from 'resident_photo' or (record_folder is not null and record_date is not null))
);

create or replace function public.record_files_waiting(p_owner_type text, p_owner_id uuid)
  returns int language sql stable security definer set search_path = public
as $$
  select case
    when p_owner_type = 'clinic_visit' and coalesce((select has_permission('medical.visits', 'read')), false)
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'blood_test' and coalesce((select has_permission('medical.blood_tests', 'read')), false)
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'procedure' and coalesce((select has_permission('medical.procedures', 'read')), false)
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'maintenance_job' and coalesce((select has_permission('maintenance.photos')), false)
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'resident_photo'
      then (select count(*)::int from held_files f
             where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null
               and case when lower(btrim(coalesce(f.record_folder, ''))) = 'medical'
                        then coalesce((select has_permission('photos.resident_medical', 'read')), false)
                        else coalesce((select has_permission('resident.record', 'read')), false) end)
    when p_owner_type = 'bill' and (coalesce((select has_permission('bills.all')), false) or coalesce((select has_permission('reports.expenses', 'read')), false))
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'bill_inbox' and (coalesce((select can_use_bills_inbox()), false) or coalesce((select has_permission('stock.delivery')), false))
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    else 0 end;
$$;
revoke all on function public.record_files_waiting(text, uuid) from public, anon;
grant execute on function public.record_files_waiting(text, uuid) to authenticated, service_role;

create or replace function public.record_file_is_held(p_owner_type text, p_owner_id uuid, p_maintenance_id uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select (has_permission('bills.all', 'read') or has_permission('reports.expenses', 'read') or has_permission('medical.visits', 'read') or has_permission('medical.blood_tests', 'read'))
     and exists (select 1 from held_files h
                  where h.filed_at is null and h.shelter_id = current_shelter_id()
                    and ((p_owner_type is not null and h.record_owner_type = p_owner_type and h.record_owner_id = p_owner_id)
                      or (p_maintenance_id is not null and h.maintenance_id = p_maintenance_id)));
$$;
revoke all on function public.record_file_is_held(text, uuid, uuid) from public, anon;
grant execute on function public.record_file_is_held(text, uuid, uuid) to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.record_files_waiting(text, uuid) owner to rls_definer;
    alter function public.record_file_is_held(text, uuid, uuid) owner to rls_definer;
  end if;
end $$;

create or replace view public.records_awaiting_document
with (security_invoker = on)
as
with today as (select (now() at time zone 'Asia/Bangkok')::date as d),
-- a bill's shape, from its lines
bill_shape as (
  select bl.bill_id,
         bool_or(bl.stock_receipt_id is not null) as has_delivery,
         bool_or(bl.maintenance_id is not null) as has_maintenance
  from public.bill_lines bl
  group by bl.bill_id
)
-- 1-3. bills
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
  -- 0580: a bill with a declared reason (history, lost, damaged, never issued) is not chased. It is still found by the plain query in the decision file.
  and b.no_invoice_reason is null
  and not exists (select 1 from public.attachments a
                  where a.owner_type = 'bill' and a.owner_id = b.id and a.purpose = 'bill')
  -- the invoice may sit on a visit the bill names (0546 copies it onto the bill, older ones are read from the visit)
  and not exists (select 1 from public.bill_lines bl
                  join public.attachments a on a.owner_type = 'clinic_visit' and a.owner_id = bl.clinic_visit_id and a.purpose in ('bill', 'retired_bill')
                  where bl.bill_id = b.id)
  -- a file held while Drive is disconnected, for the visit or the job the bill names
  and not exists (select 1 from public.bill_lines bl
                  where bl.bill_id = b.id and public.record_file_is_held(case when bl.clinic_visit_id is not null then 'clinic_visit' end, bl.clinic_visit_id, bl.maintenance_id))
  -- 0586: a photo of the bill itself held while Drive is disconnected
  and not public.record_file_is_held('bill', b.id, null)
union all
-- 4. blood tests
select bt.shelter_id, 'blood_test', bt.id, bt.date, null::numeric, bt.resident_id, r.name,
       concat_ws(' ', r.name, btt.name, bt.results)
from public.blood_tests bt
left join public.residents r on r.id = bt.resident_id
left join public.blood_test_types btt on btt.id = bt.blood_test_type_id
where not exists (select 1 from public.attachments a where a.owner_type = 'blood_test' and a.owner_id = bt.id)
union all
-- 5. clinic visits whose date has passed: never one booked for later (nothing to attach yet)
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
  and not public.record_file_is_held('clinic_visit', cv.id, null)
union all
-- 6. residents with no profile photo (the living, not those adopted)
select r.shelter_id, 'resident_photo', r.id, r.intake_date, null::numeric, r.id, r.name,
       concat_ws(' ', r.name, r.resident_code)
from public.residents r
join public.resident_current_state st on st.resident_id = r.id
where r.profile_photo_drive_file_id is null
  and not st.is_deceased
  and st.current_status not in ('Deceased', 'Adopted');


revoke all on public.records_awaiting_document from anon, authenticated, service_role;
grant select on public.records_awaiting_document to authenticated, service_role;

notify pgrst, 'reload schema';
