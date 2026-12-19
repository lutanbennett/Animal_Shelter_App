-- consumer: none
-- #nodoc t38 (database half) and t40. Lutan, 2026-12-19, in one guided session.
--
-- t40: *"Remove the lock, this is another constraint of the system which will stop operations."* A blood test report may be attached at any
--   time, a deceased resident's included. enforce_deceased_lock_attachment() (0026, never restated since) refused every write to an
--   attachment whose resident is deceased. It now lets an INSERT through when the owner is a blood test, and nothing else: UPDATE and DELETE
--   of a blood test's file, and every write to any other owner's file (resident, procedure, clinic visit ...), stay refused as before.
--   The card and row-level checks on attachments are untouched and still decide who may write.
--
-- t38: ONE view answers "which records are awaiting their document", across six record types, in one query. DERIVED, never stored: the mark
--   is the absence of a file, so it clears itself the moment the file arrives and cannot go stale (the precedent is a donation receipt's
--   "not on Drive", read from a null drive_file_id). It blocks nothing: it is a view, no constraint or trigger reads it.
--   security_invoker, so every row is decided by the select policy of the table it comes from (bills, blood_tests, clinic_visits,
--   residents) and the file test is decided by the attachments policy. No card is named, no role is named, no new card is made.
--
-- record_type values: bill_typed (a bill with neither a delivery nor a maintenance line), bill_delivery (a line names a stock delivery),
--   bill_maintenance (a line names a maintenance job), blood_test, clinic_visit (date passed), resident_photo (no profile photo).
-- NOT marked (each case is a branch below): a voided bill; a bill whose invoice sits on a visit its lines name; any record whose file is
--   waiting in held_files (Drive disconnected); a visit that is cancelled, archived or not yet past; a resident who is deceased or adopted.
-- Re-runnable.

create or replace function enforce_deceased_lock_attachment()
returns trigger
language plpgsql
as $$
declare
  v_new_id uuid;
  v_old_id uuid;
begin
  if deceased_lock_bypassed() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  -- #nodoc t40: a late lab report. Adding a file to a blood test is always allowed; changing or removing one is not.
  if tg_op = 'INSERT' and new.owner_type = 'blood_test' then
    return new;
  end if;

  if tg_op <> 'DELETE' then
    v_new_id := attachment_resident_id(new.owner_type, new.owner_id);
  end if;
  if tg_op <> 'INSERT' then
    v_old_id := attachment_resident_id(old.owner_type, old.owner_id);
  end if;

  if (v_new_id is not null and resident_is_deceased(v_new_id))
    or (v_old_id is not null and resident_is_deceased(v_old_id))
  then
    raise exception 'This resident is deceased — their record is read-only.'
      using errcode = 'restrict_violation';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

-- held_files is read by no login (0561). The view needs one yes/no from it, so a function answers, and only for a login that holds a card
-- reading one of the record types that can have a held file. It returns a boolean for a record the caller already read, nothing more.
create or replace function public.record_file_is_held(p_owner_type text, p_owner_id uuid, p_maintenance_id uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select (has_permission('bills.all', 'read') or has_permission('medical.visits', 'read') or has_permission('maintenance.bills', 'read'))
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
    alter function public.record_file_is_held(text, uuid, uuid) owner to rls_definer;
  end if;
end $$;

drop view if exists public.records_awaiting_document_counts;
drop view if exists public.records_awaiting_document;

create view public.records_awaiting_document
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
  and not exists (select 1 from public.attachments a
                  where a.owner_type = 'bill' and a.owner_id = b.id and a.purpose = 'bill')
  -- the invoice may sit on a visit the bill names (0546 copies it onto the bill, older ones are read from the visit)
  and not exists (select 1 from public.bill_lines bl
                  join public.attachments a on a.owner_type = 'clinic_visit' and a.owner_id = bl.clinic_visit_id and a.purpose in ('bill', 'retired_bill')
                  where bl.bill_id = b.id)
  -- a file held while Drive is disconnected, for the visit or the job the bill names
  and not exists (select 1 from public.bill_lines bl
                  where bl.bill_id = b.id and public.record_file_is_held(case when bl.clinic_visit_id is not null then 'clinic_visit' end, bl.clinic_visit_id, bl.maintenance_id))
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

comment on view public.records_awaiting_document is
  'Records saved without their document (0577, #nodoc t38). Derived from the absence of a file, so it clears itself; blocks nothing. security_invoker: each source table''s own select policy decides every row.';

revoke all on public.records_awaiting_document from anon, authenticated, service_role;
grant select on public.records_awaiting_document to authenticated, service_role;

-- Counted per shelter and per type, for the list and for the review hub (#nodoc t45, #rvhub).
create view public.records_awaiting_document_counts
with (security_invoker = on)
as
select shelter_id, record_type, count(*)::int as awaiting, min(record_date) as oldest
from public.records_awaiting_document
group by shelter_id, record_type;

revoke all on public.records_awaiting_document_counts from anon, authenticated, service_role;
grant select on public.records_awaiting_document_counts to authenticated, service_role;

notify pgrst, 'reload schema';
