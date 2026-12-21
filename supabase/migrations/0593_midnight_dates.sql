-- consumer: src/app/bills/list/actions.ts, src/app/medical
-- #regst t6 (docs/decisions/2026-12-21-midnight-dates.md): between 00:00 and 07:00 Thai time, current_date is still YESTERDAY
-- (Supabase's session zone is UTC), so a bill saved with no date, a payment with no paid-on date, the live test in bill_payees and
-- the overdue test in vaccination_due and blood_test_next_due all used the wrong day. Each now asks shelter_today(), and the
-- literal 'Asia/Bangkok' in four more bodies now asks shelter_time_zone(). Bodies are the live ones, changed only on those tokens.
-- Grants are untouched: create or replace keeps them, and shelter_today()/shelter_time_zone() are already public.
-- Left alone on purpose: purge_donation_tax_ids (a nightly purge of an instant-scale retention date, harmless to a day),
-- trial_seed_sample_core (sample rows, no real record), shelter_time_zone() (the single source) and shelter_region()'s fallback.

alter table bills alter column bill_date set default shelter_today();
alter table bill_remittances alter column paid_on set default shelter_today();

CREATE OR REPLACE FUNCTION public.save_bill(p_bill jsonb, p_lines jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
            case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, shelter_today()) end, v_precision,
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
      bill_date = case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, shelter_today()) end,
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
$function$;

CREATE OR REPLACE FUNCTION public.remit_bills(p_bill_ids uuid[], p_user_id uuid DEFAULT NULL::uuid, p_contact_id uuid DEFAULT NULL::uuid, p_paid_on date DEFAULT NULL::date, p_note text DEFAULT NULL::text, p_expected numeric DEFAULT NULL::numeric)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_shelter uuid := current_shelter_id();
  v_ids uuid[];
  v_count integer;
  v_total numeric;
  v_id uuid;
begin
  if not coalesce((select has_permission('bills.reimburse')), false) then
    raise exception 'remittance.not_allowed' using errcode = '42501';
  end if;
  if num_nonnulls(p_user_id, p_contact_id) <> 1 then
    raise exception 'remittance.payee_needed';
  end if;
  select array_agg(distinct x) into v_ids from unnest(p_bill_ids) x where x is not null;
  if v_ids is null then
    raise exception 'remittance.bills_needed';
  end if;
  perform 1 from bills b where b.id = any (v_ids) order by b.id for update;
  select count(*), sum(b.amount) into v_count, v_total from bills b
   where b.id = any (v_ids) and b.shelter_id = v_shelter and b.voided_at is null
     and b.paid_by_user_id is not distinct from p_user_id and b.paid_by_contact_id is not distinct from p_contact_id;
  if v_count <> cardinality(v_ids) then
    raise exception 'remittance.bill_not_owed_to_payee';
  end if;
  if exists (select 1 from bill_remittance_bills i where i.bill_id = any (v_ids) and not i.undone) then
    raise exception 'remittance.bill_already_repaid';
  end if;
  if v_total < 0 then
    raise exception 'remittance.nothing_owed';
  end if;
  if p_expected is not null and p_expected <> v_total then
    raise exception 'remittance.total_changed';
  end if;
  insert into bill_remittances (shelter_id, paid_to_user_id, paid_to_contact_id, paid_on, amount, note)
  values (v_shelter, p_user_id, p_contact_id, coalesce(p_paid_on, shelter_today()), v_total, nullif(btrim(coalesce(p_note, '')), ''))
  returning bill_remittances.id into v_id;
  insert into bill_remittance_bills (remittance_id, bill_id, shelter_id, amount)
  select v_id, b.id, v_shelter, b.amount from bills b where b.id = any (v_ids);
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bill_payees()
 RETURNS TABLE(payee_kind text, payee_id uuid, name text, is_current boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_shelter uuid := current_shelter_id();
begin
  if not (coalesce((select has_permission('bills.all')), false) or coalesce((select has_permission('bills.reimburse')), false)) then
    raise exception 'bill.payees_not_allowed' using errcode = '42501';
  end if;
  return query
  with staff as (
    select u.user_id as id,
           bool_or(u.archived_at is null and (u.starts_on is null or u.starts_on <= shelter_today())
                   and (u.ends_on is null or u.ends_on >= shelter_today())) as live
      from user_roles u where u.shelter_id = v_shelter group by u.user_id
  ),
  named as (
    select b.paid_by_user_id as uid, b.paid_by_contact_id as cid from bills b where b.shelter_id = v_shelter
  ),
  people as (
    select 'user'::text as k, s.id, coalesce(login_display_name(s.id), a.email::text) as nm, s.live
      from staff s join auth.users a on a.id = s.id
     where s.live or exists (select 1 from named n where n.uid = s.id)
    union all
    select 'contact', c.id, c.name,
           c.archived_at is null and not exists (select 1 from staff s join auth.users a on a.id = s.id
              where s.live and lower(btrim(a.email)) = lower(btrim(c.email)))
      from contacts c where c.shelter_id = v_shelter
  )
  select p.k, p.id, p.nm, p.live from people p
   where p.live or p.k = 'user' or exists (select 1 from named n where n.cid = p.id)
   order by lower(p.nm), p.id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.assign_pending_photo(p_pending_id uuid, p_assignments jsonb, p_approve boolean DEFAULT true)
 RETURNS SETOF attachments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_p pending_photos;
  v_item jsonb;
  v_resident uuid;
  v_file text;
  v_att attachments;
begin
  if not coalesce((select has_permission('photos.approve')), false) then
    raise exception 'You do not have permission to assign a photo';
  end if;

  select * into v_p from pending_photos where id = p_pending_id for update;
  if v_p.id is null then
    raise exception 'That photo is not waiting to be assigned';
  end if;

  if p_assignments is null or jsonb_typeof(p_assignments) <> 'array' or jsonb_array_length(p_assignments) = 0 then
    raise exception 'Choose at least one resident';
  end if;

  if (select count(distinct x ->> 'resident_id') from jsonb_array_elements(p_assignments) x)
     <> jsonb_array_length(p_assignments) then
    raise exception 'A resident can only be chosen once for a photo';
  end if;

  for v_item in select * from jsonb_array_elements(p_assignments) loop
    v_resident := (v_item ->> 'resident_id')::uuid;
    v_file := nullif(btrim(coalesce(v_item ->> 'drive_file_id', '')), '');
    if v_file is null then
      raise exception 'Each resident needs a file id';
    end if;
    if not exists (select 1 from residents where id = v_resident) then
      raise exception 'That resident does not exist';
    end if;

    -- Approved on save by attachments_approval_stamp (the caller can publish); uploaded_by keeps the credit.
    insert into attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, date_taken, uploaded_at, uploaded_by)
    values ('resident', v_resident, 'Shelter', v_file, v_p.file_name, (v_p.taken_at at time zone shelter_time_zone())::date,
            v_p.uploaded_at, v_p.uploaded_by)
    returning * into v_att;

    if not p_approve then
      update attachments set approved_at = null where id = v_att.id returning * into v_att;
    else
      update residents set profile_photo_drive_file_id = v_file
       where id = v_resident and profile_photo_drive_file_id is null;
    end if;

    return next v_att;
  end loop;

  delete from pending_photos where id = p_pending_id;
  return;
end;
$function$;

CREATE OR REPLACE FUNCTION public.close_deposit(p_bill uuid, p_kind uuid, p_reason text, p_expected numeric)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_shelter uuid := current_shelter_id();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_dep record;
  v_line record;
  v_deposit_kind uuid;
  v_balance numeric;
  v_id uuid;
begin
  if not coalesce((select has_permission('bills.deposit_close')), false) then
    raise exception 'deposit.close_not_allowed' using errcode = '42501';
  end if;
  if v_reason is null then
    raise exception 'deposit.reason_needed';
  end if;
  -- The lock makes two presses one after the other, so the second sees a balance of nothing.
  select b.id, b.supplier_id, b.supplier_location_id, b.no_name_on_receipt into v_dep
    from bills b where b.id = p_bill and b.shelter_id = v_shelter and b.voided_at is null for update;
  if not found then
    raise exception 'deposit.not_open';
  end if;
  select l.kind_id, l.premises_id, l.account_id, l.maintenance_id, l.resident_id, l.clinic_visit_id into v_line
    from bill_lines l join bill_kinds k on k.id = l.kind_id
   where l.bill_id = p_bill and k.key = 'deposit' and l.deposit_bill_id is null and l.amount > 0
   order by l.amount desc, l.position limit 1;
  if not found then
    raise exception 'deposit.not_open';
  end if;
  v_deposit_kind := v_line.kind_id;
  -- The same sum open_deposits() makes.
  select coalesce(sum(l.amount), 0) into v_balance
    from bill_lines l join bills b on b.id = l.bill_id join bill_kinds k on k.id = l.kind_id
   where k.key = 'deposit' and b.voided_at is null and b.shelter_id = v_shelter
     and ((l.bill_id = p_bill and l.deposit_bill_id is null) or l.deposit_bill_id = p_bill);
  if v_balance <= 0 then
    raise exception 'deposit.not_open';
  end if;
  if p_expected is distinct from v_balance then
    raise exception 'deposit.balance_changed';
  end if;
  if not exists (select 1 from bill_kinds k where k.id = p_kind and k.shelter_id = v_shelter and k.archived_at is null
                    and k.key not in ('deposit', 'discount', 'unallocated')) then
    raise exception 'deposit.kind_needed';
  end if;

  insert into bills (shelter_id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, date_precision, amount, note, is_closing_entry)
  values (v_shelter, v_dep.supplier_id, v_dep.supplier_location_id, v_dep.no_name_on_receipt or v_dep.supplier_id is null,
          (now() at time zone shelter_time_zone())::date, 'day', 0, v_reason, true)
  returning bills.id into v_id;
  insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, vat_applicable, deposit_bill_id,
                          premises_id, account_id, maintenance_id, resident_id, clinic_visit_id)
  values
    (v_shelter, v_id, 1, v_deposit_kind, v_reason, -v_balance, false, p_bill,
     v_line.premises_id, v_line.account_id, v_line.maintenance_id, v_line.resident_id, v_line.clinic_visit_id),
    (v_shelter, v_id, 2, p_kind, v_reason, v_balance, false, null,
     v_line.premises_id, v_line.account_id, v_line.maintenance_id, v_line.resident_id, v_line.clinic_visit_id);
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.receive_invoice(p_delivery uuid, p_amount numeric, p_note text, p_prices jsonb, p_photo boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_shelter uuid := current_shelter_id();
  v_prices jsonb := coalesce(p_prices, '{}'::jsonb);
  v_all boolean := coalesce((select has_permission('bills.all')), false);
  v_del stock_deliveries;
  v_bill bills;
  v_card bills_inbox;
  v_lines jsonb;
  v_sum numeric;
  v_amount numeric;
  v_date date;
  v_id uuid;
  v_vet boolean;
  v_kind uuid;
  v_kinds integer;
begin
  if not coalesce((select has_permission('stock.delivery')), false) then
    raise exception 'bill.save_not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_delivery::text, 1));
  select * into v_del from stock_deliveries where id = p_delivery and shelter_id = v_shelter;
  if not found then
    raise exception 'bill.line_subject_unknown';
  end if;
  v_date := (v_del.received_at at time zone shelter_time_zone())::date;

  select b.* into v_bill from bills b
   where b.voided_at is null and exists (select 1 from bill_lines l join stock_receipts r on r.id = l.stock_receipt_id
                                          where l.bill_id = b.id and r.delivery_id = p_delivery)
   limit 1 for update;
  if v_bill.id is null then
    select * into v_card from bills_inbox
     where delivery_id = p_delivery and bill_id is null and rejected_at is null
     order by created_at desc limit 1 for update;
  end if;

  select jsonb_agg(jsonb_build_object(
           'stock_receipt_id', r.id,
           'kind_id', coalesce(
             (select k.id from bill_kinds k where k.shelter_id = v_shelter
               and k.key = case r.item_kind when 'medication' then 'medicine' when 'diet_type' then 'food' else 'other' end),
             (select k.id from bill_kinds k where k.shelter_id = v_shelter and k.key = 'unallocated')),
           'description', coalesce(r.description, m.name, d.name),
           'amount', coalesce(
             nullif(v_prices ->> r.id::text, '')::numeric,
             (select l.amount from bill_lines l where l.bill_id = v_bill.id and l.stock_receipt_id = r.id),
             (select (e ->> 'amount')::numeric from jsonb_array_elements(v_card.prefill -> 'lines') e
               where e ->> 'stock_receipt_id' = r.id::text limit 1))
         ) order by r.created_at, r.id)
    into v_lines
    from stock_receipts r
    left join medication m on m.id = r.medication_id
    left join diet_types d on d.id = r.diet_type_id
   where r.delivery_id = p_delivery;
  select coalesce(sum((e ->> 'amount')::numeric), 0) into v_sum from jsonb_array_elements(v_lines) e;

  if v_bill.id is not null then
    -- Their own bill, untouched since receiving made it: the new item joins it. Anything else is left alone.
    if not v_all or v_bill.added_by is distinct from auth.uid() or v_bill.correction_reason is not null
       or exists (select 1 from bill_lines l left join stock_receipts r on r.id = l.stock_receipt_id
                   where l.bill_id = v_bill.id and not l.is_unallocated and r.delivery_id is distinct from p_delivery) then
      return jsonb_build_object('state', 'locked');
    end if;
    v_amount := coalesce(p_amount, v_bill.amount);
    if v_sum > v_amount then
      return jsonb_build_object('state', 'over');
    end if;
    update bills set amount = v_amount where id = v_bill.id;
    delete from bill_lines where bill_id = v_bill.id;
    v_vet := exists (select 1 from supplier_kinds sk join bill_kinds k on k.id = sk.kind_id
                      where sk.supplier_id = v_bill.supplier_id and k.key = 'vet_appointment');
    insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, stock_receipt_id, vat_applicable)
    select v_shelter, v_bill.id, e.ord::int, (e.line ->> 'kind_id')::uuid, e.line ->> 'description', (e.line ->> 'amount')::numeric,
           (e.line ->> 'stock_receipt_id')::uuid,
           coalesce((select k.vat_rule = 'vat' or (k.vat_rule = 'medication' and v_vet) from bill_kinds k where k.id = (e.line ->> 'kind_id')::uuid), false)
      from jsonb_array_elements(v_lines) with ordinality e (line, ord);
    if v_sum < v_amount then
      select count(*), (array_agg(sk.kind_id))[1] into v_kinds, v_kind from supplier_kinds sk where sk.supplier_id = v_bill.supplier_id;
      if v_kinds <> 1 then
        select id into v_kind from bill_kinds where shelter_id = v_shelter and key = 'unallocated';
      end if;
      insert into bill_lines (shelter_id, bill_id, position, kind_id, description, amount, is_unallocated, vat_applicable)
      values (v_shelter, v_bill.id, jsonb_array_length(v_lines) + 1, v_kind, 'Unallocated', v_amount - v_sum, true,
              coalesce((select k.vat_rule = 'vat' or (k.vat_rule = 'medication' and v_vet) from bill_kinds k where k.id = v_kind), false));
    end if;
    update bill_lines set vat_amount = case when vat_applicable then round(amount * 7 / 107, 2) end where bill_id = v_bill.id;
    return jsonb_build_object('state', 'billed', 'bill', v_bill.id);
  end if;

  if v_card.id is null then
    if p_amount is null and v_sum = 0 and v_prices = '{}'::jsonb and not coalesce(p_photo, false) then
      return jsonb_build_object('state', 'none');
    end if;
    insert into bills_inbox (shelter_id, delivery_id, supplier_id, bill_date, amount, note, prefill)
    values (v_shelter, p_delivery, v_del.supplier_id, v_date, p_amount, nullif(btrim(coalesce(p_note, '')), ''), jsonb_build_object('lines', v_lines))
    returning id into v_id;
    v_amount := p_amount;
  else
    v_id := v_card.id;
    v_amount := coalesce(p_amount, v_card.amount);
    update bills_inbox set amount = v_amount, note = coalesce(note, nullif(btrim(coalesce(p_note, '')), '')),
           prefill = jsonb_build_object('lines', v_lines)
     where id = v_id;
  end if;

  if v_all and v_amount is not null then
    if v_sum > v_amount then
      return jsonb_build_object('state', 'over', 'card', v_id);
    end if;
    v_id := finalise_bill_card(v_id,
      jsonb_build_object('supplier_id', v_del.supplier_id, 'bill_date', v_date, 'amount', v_amount,
                         'note', coalesce(v_card.note, nullif(btrim(coalesce(p_note, '')), ''))),
      v_lines);
    return jsonb_build_object('state', 'billed', 'bill', v_id);
  end if;
  return jsonb_build_object('state', 'waiting', 'card', v_id);
end;
$function$;

create or replace view public.vaccination_due with (security_invoker = on) as
 SELECT r.id AS resident_id,
    r.name AS resident_name,
    it.id AS immunization_type_id,
    it.name AS immunization_type_name,
    it.name_th AS immunization_type_name_th,
    it.interval_months,
    lr.last_administered,
        CASE
            WHEN ((lr.last_administered IS NOT NULL) AND (it.interval_months IS NOT NULL)) THEN ((lr.last_administered + ((it.interval_months || ' months'::text))::interval))::date
            ELSE NULL::date
        END AS next_due_date,
    (lr.last_administered IS NULL) AS never_given,
    (it.interval_months IS NOT NULL) AS has_interval,
    ((lr.last_administered IS NULL) OR ((it.interval_months IS NOT NULL) AND (((lr.last_administered + ((it.interval_months || ' months'::text))::interval))::date < shelter_today()))) AS is_overdue,
    private.labels_keep(jsonb_build_object('immunization_type_name', (it.labels -> 'name'::text))) AS labels
   FROM (((residents r
     JOIN resident_current_state s ON ((s.resident_id = r.id)))
     CROSS JOIN immunization_types it)
     LEFT JOIN LATERAL ( SELECT max(ir.date_administered) AS last_administered
           FROM immunization_records ir
          WHERE ((ir.resident_id = r.id) AND (ir.immunization_type_id = it.id) AND (ir.archived_at IS NULL))) lr ON (true))
  WHERE ((s.current_status <> ALL (ARRAY['Deceased'::text, 'Adopted'::text])) AND (it.is_mandatory OR (lr.last_administered IS NOT NULL)));

create or replace view public.blood_test_next_due with (security_invoker = on) as
 SELECT r.id AS resident_id,
    r.name AS resident_name,
    r.blood_test_interval_months AS interval_months,
    lt.last_tested,
        CASE
            WHEN (lt.last_tested IS NOT NULL) THEN ((lt.last_tested + ((r.blood_test_interval_months || ' months'::text))::interval))::date
            ELSE NULL::date
        END AS next_due_date,
    ((lt.last_tested IS NULL) OR (((lt.last_tested + ((r.blood_test_interval_months || ' months'::text))::interval))::date < shelter_today())) AS is_overdue,
    (lt.last_tested IS NULL) AS never_tested
   FROM ((residents r
     JOIN resident_current_state s ON ((s.resident_id = r.id)))
     LEFT JOIN LATERAL ( SELECT max(bt.date) AS last_tested
           FROM blood_tests bt
          WHERE (bt.resident_id = r.id)) lt ON (true))
  WHERE (s.current_status <> ALL (ARRAY['Deceased'::text, 'Adopted'::text]));

create or replace view public.records_awaiting_document with (security_invoker = on) as
 WITH today AS (
         SELECT ((now() AT TIME ZONE shelter_time_zone()))::date AS d
        ), bill_shape AS (
         SELECT bl.bill_id,
            bool_or((bl.stock_receipt_id IS NOT NULL)) AS has_delivery,
            bool_or((bl.maintenance_id IS NOT NULL)) AS has_maintenance
           FROM bill_lines bl
          GROUP BY bl.bill_id
        )
 SELECT b.shelter_id,
        CASE
            WHEN s.has_delivery THEN 'bill_delivery'::text
            WHEN s.has_maintenance THEN 'bill_maintenance'::text
            ELSE 'bill_typed'::text
        END AS record_type,
    b.id AS record_id,
    COALESCE(b.bill_date, b.bill_period, ((b.created_at AT TIME ZONE shelter_time_zone()))::date) AS record_date,
    b.amount,
    NULL::uuid AS resident_id,
    sup.name AS subject,
    concat_ws(' '::text, sup.name, b.note, (b.amount)::text) AS search_text
   FROM ((bills b
     LEFT JOIN bill_shape s ON ((s.bill_id = b.id)))
     LEFT JOIN suppliers sup ON (((sup.id = b.supplier_id) AND (sup.shelter_id = b.shelter_id))))
  WHERE ((b.voided_at IS NULL) AND (b.no_invoice_reason IS NULL) AND (NOT (EXISTS ( SELECT 1
           FROM attachments a
          WHERE ((a.owner_type = 'bill'::attachment_owner_type) AND (a.owner_id = b.id) AND (a.purpose = 'bill'::text))))) AND (NOT (EXISTS ( SELECT 1
           FROM (bill_lines bl
             JOIN attachments a ON (((a.owner_type = 'clinic_visit'::attachment_owner_type) AND (a.owner_id = bl.clinic_visit_id) AND (a.purpose = ANY (ARRAY['bill'::text, 'retired_bill'::text])))))
          WHERE (bl.bill_id = b.id)))) AND (NOT (EXISTS ( SELECT 1
           FROM bill_lines bl
          WHERE ((bl.bill_id = b.id) AND record_file_is_held(
                CASE
                    WHEN (bl.clinic_visit_id IS NOT NULL) THEN 'clinic_visit'::text
                    ELSE NULL::text
                END, bl.clinic_visit_id, bl.maintenance_id))))) AND (NOT record_file_is_held('bill'::text, b.id, NULL::uuid)))
UNION ALL
 SELECT bt.shelter_id,
    'blood_test'::text AS record_type,
    bt.id AS record_id,
    bt.date AS record_date,
    NULL::numeric AS amount,
    bt.resident_id,
    r.name AS subject,
    concat_ws(' '::text, r.name, btt.name, bt.results) AS search_text
   FROM ((blood_tests bt
     LEFT JOIN residents r ON ((r.id = bt.resident_id)))
     LEFT JOIN blood_test_types btt ON ((btt.id = bt.blood_test_type_id)))
  WHERE (NOT (EXISTS ( SELECT 1
           FROM attachments a
          WHERE ((a.owner_type = 'blood_test'::attachment_owner_type) AND (a.owner_id = bt.id)))))
UNION ALL
 SELECT cv.shelter_id,
    'clinic_visit'::text AS record_type,
    cv.id AS record_id,
    ((cv.appointment_date AT TIME ZONE shelter_time_zone()))::date AS record_date,
    NULL::numeric AS amount,
    cv.resident_id,
    r.name AS subject,
    concat_ws(' '::text, r.name, cv.reason, cv.doctor_name) AS search_text
   FROM (clinic_visits cv
     LEFT JOIN residents r ON ((r.id = cv.resident_id)))
  WHERE ((((cv.appointment_date AT TIME ZONE shelter_time_zone()))::date < ( SELECT today.d
           FROM today)) AND ((cv.status)::text <> 'cancelled'::text) AND (cv.archived_at IS NULL) AND (NOT (EXISTS ( SELECT 1
           FROM attachments a
          WHERE ((a.owner_type = 'clinic_visit'::attachment_owner_type) AND (a.owner_id = cv.id) AND (a.purpose = ANY (ARRAY['report'::text, 'bill'::text, 'retired_bill'::text])))))) AND (NOT (EXISTS ( SELECT 1
           FROM ((bill_lines bl
             JOIN attachments a ON (((a.owner_type = 'bill'::attachment_owner_type) AND (a.owner_id = bl.bill_id) AND (a.purpose = 'bill'::text))))
             JOIN bills bb ON (((bb.id = bl.bill_id) AND (bb.voided_at IS NULL))))
          WHERE (bl.clinic_visit_id = cv.id)))) AND (NOT record_file_is_held('clinic_visit'::text, cv.id, NULL::uuid)))
UNION ALL
 SELECT r.shelter_id,
    'resident_photo'::text AS record_type,
    r.id AS record_id,
    r.intake_date AS record_date,
    NULL::numeric AS amount,
    r.id AS resident_id,
    r.name AS subject,
    concat_ws(' '::text, r.name, r.resident_code) AS search_text
   FROM (residents r
     JOIN resident_current_state st ON ((st.resident_id = r.id)))
  WHERE ((r.profile_photo_drive_file_id IS NULL) AND (NOT st.is_deceased) AND (st.current_status <> ALL (ARRAY['Deceased'::text, 'Adopted'::text])));

grant select on vaccination_due, blood_test_next_due, records_awaiting_document to authenticated, service_role;
