-- consumer: none yet (bill-reason-app, next batch: src/lib/bills/save.ts, src/lib/bills/import-bill.ts, scripts/lib/bills-load.mjs, the bill screen)
-- #blimp t56 + #slgap t5/t6 (Lutan, 2026-12-19): ONE reason a bill has no invoice: history | lost | damaged | never_issued.
--   FIRST DELIBERATE STORED EXCEPTION to 0577's derived mark (see docs/decisions/2026-12-19-bill-no-invoice-reason.md). Do not remove as an inconsistency.
--   lost, damaged, never_issued need a payment_slip file on the bill (trigger); history needs none. Stamped via save_bill() key 'no_invoice_reason' on create only.
--   declare_no_invoice / undo_no_invoice ask bills.correct, as an edit of an existing bill does. The view leaves such a bill out; it is not a document.
-- Re-runnable.

alter table public.bills add column if not exists no_invoice_reason text;
alter table public.bills add column if not exists no_invoice_declared_by uuid;
alter table public.bills add column if not exists no_invoice_declared_at timestamptz;
alter table public.bills add column if not exists no_invoice_note text;
alter table public.bills drop constraint if exists bills_no_invoice_reason_check;
alter table public.bills add constraint bills_no_invoice_reason_check check (no_invoice_reason is null or no_invoice_reason in ('history','lost','damaged','never_issued'));

create or replace function public.bills_no_invoice_needs_slip()
  returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.no_invoice_reason in ('lost','damaged','never_issued')
     and not exists (select 1 from attachments a where a.owner_type = 'bill' and a.owner_id = new.id and a.purpose = 'payment_slip') then
    raise exception 'bill.no_invoice_needs_slip' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.bills_no_invoice_needs_slip() from public, anon;
do $$ begin if exists (select 1 from pg_roles where rolname = 'rls_definer') then alter function public.bills_no_invoice_needs_slip() owner to rls_definer; end if; end $$;
drop trigger if exists bills_no_invoice_needs_slip on public.bills;
create trigger bills_no_invoice_needs_slip before insert or update of no_invoice_reason on public.bills
  for each row when (new.no_invoice_reason is not null) execute function public.bills_no_invoice_needs_slip();

create or replace function public.declare_no_invoice(p_bill uuid, p_reason text, p_note text default null)
  returns void language plpgsql security definer set search_path = public
as $$
declare v_voided timestamptz;
begin
  if not coalesce((select has_permission('bills.correct')), false) then
    raise exception 'bill.correct_not_allowed' using errcode = '42501';
  end if;
  if p_reason is null or p_reason not in ('history','lost','damaged','never_issued') then
    raise exception 'bill.no_invoice_reason_unknown';
  end if;
  select voided_at into v_voided from bills where id = p_bill and (is_trusted_caller() or shelter_id = current_shelter_id()) for update;
  if not found then raise exception 'bill.not_found'; end if;
  if v_voided is not null then raise exception 'bill.voided'; end if;
  update bills set no_invoice_reason = p_reason, no_invoice_declared_by = auth.uid(), no_invoice_declared_at = now(),
         no_invoice_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_bill;
end;
$$;

create or replace function public.undo_no_invoice(p_bill uuid)
  returns void language plpgsql security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('bills.correct')), false) then
    raise exception 'bill.correct_not_allowed' using errcode = '42501';
  end if;
  update bills set no_invoice_reason = null, no_invoice_declared_by = null, no_invoice_declared_at = null, no_invoice_note = null
   where id = p_bill and (is_trusted_caller() or shelter_id = current_shelter_id());
  if not found then raise exception 'bill.not_found'; end if;
end;
$$;
revoke all on function public.declare_no_invoice(uuid, text, text), public.undo_no_invoice(uuid) from public, anon;
grant execute on function public.declare_no_invoice(uuid, text, text), public.undo_no_invoice(uuid) to authenticated, service_role;
do $$ begin if exists (select 1 from pg_roles where rolname = 'rls_definer') then
  alter function public.declare_no_invoice(uuid, text, text) owner to rls_definer;
  alter function public.undo_no_invoice(uuid) owner to rls_definer; end if; end $$;

create or replace function public.save_bill(p_bill jsonb, p_lines jsonb)
  returns uuid
  language plpgsql
  security definer
  set search_path = public
as $$
declare
  v_id uuid := nullif(p_bill ->> 'id', '')::uuid;
  v_shelter uuid;
  v_voided timestamptz;
  v_supplier uuid := nullif(p_bill ->> 'supplier_id', '')::uuid;
  v_location uuid := nullif(p_bill ->> 'supplier_location_id', '')::uuid;
  v_precision text := coalesce(nullif(p_bill ->> 'date_precision', ''), 'day');
  v_amount numeric := (nullif(p_bill ->> 'amount', ''))::numeric(12, 2);
  v_reason text := nullif(btrim(coalesce(p_bill ->> 'correction_reason', '')), '');
  v_vet_supplier boolean;
  v_total numeric;
  v_kind uuid;
  v_kinds integer;
  v_count integer;
  v_next integer;
  v_header_vat numeric := (nullif(p_bill ->> 'vat_amount', ''))::numeric(12, 2);
  v_rest jsonb;
  v_applies boolean;
  v_typed numeric;
  v_line_vat numeric;
  -- 0553 (#stexp): who paid. A caller that sends neither key leaves it as it is.
  v_paid_said boolean := p_bill ? 'paid_by_contact_id' or p_bill ? 'paid_by_user_id';
  v_paid_contact uuid := nullif(p_bill ->> 'paid_by_contact_id', '')::uuid;
  v_paid_user uuid := nullif(p_bill ->> 'paid_by_user_id', '')::uuid;
  -- 0579 (#invno): the supplier's own number, optional. A caller that sends no key leaves it as it is; a blank clears it.
  v_inv_said boolean := p_bill ? 'invoice_number';
  v_inv text := nullif(btrim(coalesce(p_bill ->> 'invoice_number', '')), '');
  -- 0580: why this bill has no invoice. Read on CREATE only; an edit never touches it (declare_no_invoice / undo_no_invoice are the way).
  v_noinv text := nullif(btrim(coalesce(p_bill ->> 'no_invoice_reason', '')), '');
begin
  if not coalesce((select has_permission('bills.all')), false) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  if v_amount is null then
    raise exception 'bill.amount_needed';
  end if;
  if jsonb_typeof(coalesce(p_lines, '[]'::jsonb)) <> 'array' then
    raise exception 'bill.lines_unreadable';
  end if;

  -- A typed VAT figure needs a price it fits inside, on a line that is not marked as carrying none.
  if exists (select 1 from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) e (line)
              where nullif(e.line ->> 'vat_amount', '')::numeric > 0 and not (e.line ->> 'vat_applicable')::boolean) then
    raise exception 'bill.vat_on_exempt_line';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) e (line)
              where not coalesce((e.line ->> 'is_unallocated')::boolean, false)
                and abs(nullif(e.line ->> 'vat_amount', '')::numeric) > abs(coalesce(nullif(e.line ->> 'amount', '')::numeric, 0))) then
    raise exception 'bill.vat_over_price';
  end if;

  if v_id is null then
    v_shelter := current_shelter_id();
  else
    if not coalesce((select has_permission('bills.correct')), false) then
      raise exception 'bill.correct_not_allowed' using errcode = '42501';
    end if;
    select shelter_id, voided_at into v_shelter, v_voided from bills
     where id = v_id and (is_trusted_caller() or shelter_id = current_shelter_id()) for update;
    if not found then
      raise exception 'bill.not_found';
    end if;
    if v_voided is not null then
      raise exception 'bill.voided';
    end if;
    if v_reason is null then
      raise exception 'bill.reason_needed';
    end if;
  end if;

  if v_supplier is not null and not exists (select 1 from suppliers s where s.id = v_supplier and s.shelter_id = v_shelter) then
    raise exception 'bill.supplier_unknown';
  end if;
  if v_location is not null and not exists (select 1 from supplier_locations l where l.id = v_location and l.supplier_id = v_supplier) then
    raise exception 'bill.supplier_unknown';
  end if;

  if v_id is null then
    insert into bills (no_invoice_reason, no_invoice_declared_by, no_invoice_declared_at, invoice_number, paid_by_contact_id, paid_by_user_id, shelter_id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, date_precision, bill_period, amount, vat_amount, note)
    values (v_noinv, case when v_noinv is not null then auth.uid() end, case when v_noinv is not null then now() end, v_inv, v_paid_contact, v_paid_user, v_shelter, v_supplier, v_location, coalesce((p_bill ->> 'no_name_on_receipt')::boolean, false),
            case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, current_date) end, v_precision,
            nullif(p_bill ->> 'bill_period', '')::date, v_amount, nullif(p_bill ->> 'vat_amount', '')::numeric,
            nullif(btrim(coalesce(p_bill ->> 'note', '')), ''))
    returning id into v_id;
  else
    update bills set
      invoice_number = case when v_inv_said then v_inv else invoice_number end,
      paid_by_contact_id = case when v_paid_said then v_paid_contact else paid_by_contact_id end,
      paid_by_user_id = case when v_paid_said then v_paid_user else paid_by_user_id end,
      supplier_id = v_supplier, supplier_location_id = v_location,
      no_name_on_receipt = coalesce((p_bill ->> 'no_name_on_receipt')::boolean, false),
      bill_date = case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, current_date) end,
      date_precision = v_precision, bill_period = nullif(p_bill ->> 'bill_period', '')::date,
      amount = v_amount, vat_amount = nullif(p_bill ->> 'vat_amount', '')::numeric,
      note = nullif(btrim(coalesce(p_bill ->> 'note', '')), ''), correction_reason = v_reason
    where id = v_id;
    delete from bill_lines where bill_id = v_id;
  end if;

  v_vet_supplier := coalesce((select s.is_vet from suppliers s where s.id = v_supplier), false);

  insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, vat_applicable, vat_amount, premises_id,
                          account_id, covers_month, stock_receipt_id, maintenance_id, resident_id, clinic_visit_id, vat_is_typed, deposit_bill_id)
  select v_shelter, v_id, e.ord::int, nullif(e.line ->> 'kind_id', '')::uuid, nullif(btrim(coalesce(e.line ->> 'description', '')), ''),
         nullif(e.line ->> 'amount', '')::numeric,
         coalesce((e.line ->> 'vat_applicable')::boolean, case when nullif(e.line ->> 'vat_amount', '')::numeric > 0 then true end,
                  (select k.vat_rule = 'vat' or (k.vat_rule = 'medication' and v_vet_supplier) from bill_kinds k
                    where k.id = nullif(e.line ->> 'kind_id', '')::uuid), false),
         nullif(e.line ->> 'vat_amount', '')::numeric, nullif(e.line ->> 'premises_id', '')::uuid,
         nullif(e.line ->> 'account_id', '')::uuid, nullif(e.line ->> 'covers_month', '')::date,
         nullif(e.line ->> 'stock_receipt_id', '')::uuid, nullif(e.line ->> 'maintenance_id', '')::uuid,
         nullif(e.line ->> 'resident_id', '')::uuid, nullif(e.line ->> 'clinic_visit_id', '')::uuid,
         nullif(e.line ->> 'vat_amount', '') is not null, nullif(e.line ->> 'deposit_bill_id', '')::uuid
    from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) with ordinality e (line, ord)
   where not coalesce((e.line ->> 'is_unallocated')::boolean, false);

  select coalesce(sum(amount), 0), count(*), coalesce(max(position), 0) + 1 into v_total, v_count, v_next from bill_lines where bill_id = v_id;
  if v_total > v_amount then
    raise exception 'bill.lines_over_total';
  end if;
  if v_total < v_amount or v_count = 0 then
    select count(*), (array_agg(sk.kind_id))[1] into v_kinds, v_kind from supplier_kinds sk where sk.supplier_id = v_supplier;
    if v_kinds <> 1 then
      select id into v_kind from bill_kinds where shelter_id = v_shelter and key = 'unallocated';
    end if;
    -- The person may have said what the VAT on the remainder is: a line sent back with is_unallocated carries it.
    select e.line into v_rest from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) e (line)
     where coalesce((e.line ->> 'is_unallocated')::boolean, false) limit 1;
    v_typed := nullif(v_rest ->> 'vat_amount', '')::numeric;
    v_applies := coalesce((v_rest ->> 'vat_applicable')::boolean, case when v_typed > 0 then true end,
                          (select k.vat_rule = 'vat' or (k.vat_rule = 'medication' and v_vet_supplier) from bill_kinds k where k.id = v_kind), false);
    if v_typed > v_amount - v_total then
      raise exception 'bill.vat_over_price';
    end if;
    insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, vat_applicable, vat_amount, vat_is_typed, is_unallocated)
    values (v_shelter, v_id, v_next, v_kind, 'Unallocated', v_amount - v_total, v_applies, v_typed, v_typed is not null, true);
  end if;

  -- Work out each line's VAT: a price includes it, so it is 7/107 of the price. A typed figure stands.
  update bill_lines set vat_amount = case
      when not vat_applicable then case when vat_is_typed then 0 end
      when vat_is_typed then vat_amount
      else round(amount * 7 / 107, 2) end
   where bill_id = v_id;

  -- The VAT printed on the receipt is the figure trusted. The lines may differ by 1 baht or 0.5% of it, whichever is larger.
  -- With no printed figure there is nothing to reconcile with.
  if v_header_vat is not null then
    select coalesce(sum(vat_amount), 0) into v_line_vat from bill_lines where bill_id = v_id;
    if abs(v_line_vat - v_header_vat) > greatest(1, v_header_vat * 0.005) then
      raise exception 'bill.vat_not_reconciled';
    end if;
  end if;
  return v_id;
end;
$$;

revoke all on function public.save_bill(jsonb, jsonb) from public, anon;
grant execute on function public.save_bill(jsonb, jsonb) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.save_bill(jsonb, jsonb) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';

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
  'Records saved without their document (0577, #nodoc t38; 0580 leaves out a bill with a declared no-invoice reason). Derived from the absence of a file, so it clears itself; blocks nothing. security_invoker: each source table''s own select policy decides every row.';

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
