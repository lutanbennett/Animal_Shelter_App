-- consumer: src/app/bills/list/BillForm.tsx, src/lib/bills/form-options.ts, src/app/management/suppliers/SuppliersTable.tsx
-- #orgcl t7. suppliers.is_vet: the supplier treats animals, so medicine bought from it carries VAT. A SEPARATE field from
-- is_clinic (Lutan, 2026-12-14): is_clinic is a place visits are booked at; is_vet is the supplier's nature for the VAT rule.
-- save_bill() read the vet_appointment kind in the supplier's own ticked list; it now reads this column. The backfill applies
-- that same test once, so no bill's VAT changes on the day this lands. Re-runnable.
alter table public.suppliers add column if not exists is_vet boolean not null default false;
comment on column public.suppliers.is_vet is 'Treats animals: medicine bought from this supplier carries VAT (the medication VAT rule). Not the same as is_clinic.';
update public.suppliers s set is_vet = true
 where not s.is_vet and exists (select 1 from public.supplier_kinds sk join public.bill_kinds k on k.id = sk.kind_id
                                 where sk.supplier_id = s.id and k.key = 'vet_appointment');

-- The column guard: is_vet decides money, so a clinics editor may not change it either.
create or replace function public.suppliers_clinic_column_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.is_clinic is distinct from old.is_clinic
      or new.is_vet is distinct from old.is_vet
      or new.archived_at is distinct from old.archived_at
      or new.archived_by is distinct from old.archived_by
      or new.archive_reason is distinct from old.archive_reason
      or new.delivery_method is distinct from old.delivery_method
      or new.email_domains is distinct from old.email_domains)
     and not public.is_trusted_caller()
     and current_setting('app.clinic_remove', true) is distinct from 'on'
     and not coalesce(public.has_permission('suppliers.directory'), false)
     and not coalesce(public.has_permission('merch.manage'), false) then
    raise exception 'suppliers.column_not_allowed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;

-- save_bill(): 0553's, with v_vet_supplier read from suppliers.is_vet.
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
                and nullif(e.line ->> 'vat_amount', '')::numeric > coalesce(nullif(e.line ->> 'amount', '')::numeric, 0)) then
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
    insert into bills (paid_by_contact_id, paid_by_user_id, shelter_id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, date_precision, bill_period, amount, vat_amount, note)
    values (v_paid_contact, v_paid_user, v_shelter, v_supplier, v_location, coalesce((p_bill ->> 'no_name_on_receipt')::boolean, false),
            case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, current_date) end, v_precision,
            nullif(p_bill ->> 'bill_period', '')::date, v_amount, nullif(p_bill ->> 'vat_amount', '')::numeric,
            nullif(btrim(coalesce(p_bill ->> 'note', '')), ''))
    returning id into v_id;
  else
    update bills set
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
