-- consumer: none
-- #bdisc t1 (schema half) and #bdpst t2 + t3: a Discount kind, a Deposit kind, negative money, and the link from a settling line to its deposit.
-- docs/decisions/2026-12-15-bill-discount-and-deposit-schema.md is the specification of what the app half must do. Re-runnable.
--
--   Discount, Deposit    two cost types, seeded per shelter, VAT preset none. Negative VAT on a discount is #bdisc t4 and is NOT here.
--   bill_lines.amount    may be below zero for those two kinds only. Any other kind is refused: bill.negative_line_kind.
--   bills.amount         may be below zero only when a line of the bill settles a deposit: bill.negative_needs_deposit.
--   bill_lines.deposit_bill_id  on a Deposit line, the deposit bill it settles. Many lines (so many final bills, or many lines of one) may
--                        name the same deposit, which is how a long stay billed in parts settles one deposit. A deposit is open while
--                        its Deposit lines and the lines naming it do not add to zero.
--   save_bill()          0527's, plus deposit_bill_id on a line.
-- A refusal is a key, and a string here carries no semicolon and no double dash (check-migration-grants.mjs).

-- The two kinds, for every shelter that exists.
do $$
declare s record;
begin
  for s in select id from public.shelters loop
    perform set_config('request.headers', json_build_object('x-shelter-id', s.id::text)::text, true);
    insert into public.bill_kinds (key, label, sort, vat_rule, shelter_id) values
      ('discount', 'Discount', 80, 'none', s.id), ('deposit', 'Deposit', 85, 'none', s.id)
    on conflict (shelter_id, key) do nothing;
  end loop;
  perform set_config('request.headers', '', true);
end $$;

-- A new shelter gets them too. 0526's body, plus the two kinds.
create or replace function public.seed_shelter_defaults(p_shelter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  -- 0419: the shelter-scope policies read the x-shelter-id request header. A product administrator's request names no shelter, or another one,
  -- so every write below was refused. Scope this call (this transaction only) to the shelter being set up, after the checks above.
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);

  insert into public.site_pages (slug, title, body, shelter_id) values
    ('our-story', 'Our story', '', p_shelter),
    ('how-to-adopt', 'How adoption works', '', p_shelter),
    ('foster', 'Foster with us', '', p_shelter),
    ('volunteer', 'Volunteer with us', '', p_shelter),
    ('donate', 'Donate', '', p_shelter),
    ('international-adoption', 'International adoption', '', p_shelter),
    ('shelter-friends-join', 'Become a Shelter Friend', '', p_shelter),
    ('about', 'About & visiting us', '', p_shelter)
  on conflict (shelter_id, slug) do nothing;

  insert into public.public_stat_switches (key, shelter_id) values
    ('in_care', p_shelter), ('adopted_this_year', p_shelter), ('in_foster', p_shelter), ('in_treatment', p_shelter)
  on conflict (shelter_id, key) do nothing;

  insert into public.bill_kinds (key, label, sort, vat_rule, shelter_id) values
    ('vet_appointment', 'Vet appointment', 10, 'vat', p_shelter), ('food', 'Food', 20, 'exempt', p_shelter), ('medicine', 'Medicine', 30, 'medication', p_shelter),
    ('maintenance', 'Maintenance', 40, 'none', p_shelter), ('materials', 'Materials and equipment', 50, 'none', p_shelter),
    ('cleaning_products', 'Cleaning products', 60, 'none', p_shelter), ('utilities', 'Utilities', 70, 'none', p_shelter), ('discount', 'Discount', 80, 'none', p_shelter), ('deposit', 'Deposit', 85, 'none', p_shelter), ('other', 'Other', 900, 'none', p_shelter)
  on conflict (shelter_id, key) do nothing;
  insert into public.bill_kinds (key, label, sort, vat_rule, archived_at, shelter_id)
    values ('unallocated', 'Unallocated', 910, 'none', now(), p_shelter)
  on conflict (shelter_id, key) do nothing;
  insert into public.bill_kinds (key, label, sort, vat_rule, parent_id, shelter_id)
  select v.key, v.label, v.sort, 'none', par.id, p_shelter
    from (values ('utility_water', 'Water', 10), ('utility_electricity', 'Electricity', 20), ('utility_internet', 'Internet', 30),
                 ('utility_phone', 'Phone', 40), ('utility_gas', 'Gas', 50), ('utility_waste', 'Waste', 60)) as v(key, label, sort)
    join public.bill_kinds par on par.shelter_id = p_shelter and par.key = 'utilities'
  on conflict (shelter_id, key) do nothing;

  insert into public.frequency (label, doses_per_day, interval_count, interval_unit, shelter_id) values
    ('Once daily', 1, null, null, p_shelter), ('Twice daily', 2, null, null, p_shelter), ('Three times daily', 3, null, null, p_shelter),
    ('Every 8 hours', 3, null, null, p_shelter), ('Every 12 hours', 2, null, null, p_shelter), ('As needed', null, null, null, p_shelter),
    ('Every other day', null, 2, 'day', p_shelter), ('Weekly', null, 1, 'week', p_shelter), ('Every 2 weeks', null, 2, 'week', p_shelter),
    ('Monthly', null, 1, 'month', p_shelter)
  on conflict (shelter_id, label) do nothing;

  -- 0417: one row of defaults, so the Stocktaking switches and the Website editor have something to update.
  insert into public.site_content (shelter_id) values (p_shelter) on conflict (shelter_id) do nothing;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end;
$$;

-- The line: a negative price is allowed by the table and judged by the line rule (it needs the kind). A deposit link, and the VAT
-- sanity checks, which compared a VAT figure to a price and so assumed the price was not negative.
alter table public.bill_lines drop constraint if exists bill_lines_amount_check;
alter table public.bill_lines add column if not exists deposit_bill_id uuid;
alter table public.bill_lines drop constraint if exists bill_lines_deposit_fkey;
alter table public.bill_lines add constraint bill_lines_deposit_fkey foreign key (deposit_bill_id, shelter_id) references public.bills (id, shelter_id);
create index if not exists bill_lines_deposit_idx on public.bill_lines (deposit_bill_id) where deposit_bill_id is not null;
comment on column public.bill_lines.deposit_bill_id is 'On a Deposit line that settles a deposit: the bill that holds the deposit paid up front. Many lines may name one deposit, so one deposit can be settled across several final bills.';
comment on column public.bill_lines.amount is 'Price in baht INCLUDING VAT. Null is not priced, 0 is free. Below zero only for a Discount or a Deposit line.';
alter table public.bill_lines drop constraint if exists bill_lines_vat_sane;
alter table public.bill_lines add constraint bill_lines_vat_sane check (vat_amount is null or (vat_amount >= 0 and vat_amount <= greatest(coalesce(amount, 0), 0)));

alter table public.bills drop constraint if exists bills_amount_check;
alter table public.bills drop constraint if exists bills_vat_sane;
alter table public.bills add constraint bills_vat_sane check (vat_amount is null or (vat_amount >= 0 and vat_amount <= greatest(amount, 0)));
comment on column public.bills.amount is 'The total as printed, VAT included, in baht. Below zero only for a refund: a bill with a line that settles a deposit.';

-- The line rules, 0526's body plus the negative-kind rule and the deposit link rule.
create or replace function public.bill_lines_rules()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_key text;
  v_parent text;
  v_dep_ok boolean;
begin
  -- Plain foreign keys ignore row security, so say that each thing named is this shelter's.
  if (new.premises_id is not null and not exists (select 1 from premises x where x.id = new.premises_id and x.shelter_id = new.shelter_id))
     or (new.account_id is not null and not exists (select 1 from bill_accounts x where x.id = new.account_id and x.shelter_id = new.shelter_id))
     or (new.stock_receipt_id is not null and not exists (select 1 from stock_receipts x where x.id = new.stock_receipt_id and x.shelter_id = new.shelter_id))
     or (new.maintenance_id is not null and not exists (select 1 from maintenance x where x.id = new.maintenance_id and x.shelter_id = new.shelter_id))
     or (new.resident_id is not null and not exists (select 1 from residents x where x.id = new.resident_id and x.shelter_id = new.shelter_id))
     or (new.clinic_visit_id is not null and not exists (select 1 from clinic_visits x where x.id = new.clinic_visit_id and x.shelter_id = new.shelter_id)) then
    raise exception 'bill.line_subject_unknown';
  end if;
  if new.clinic_visit_id is not null and not exists (select 1 from clinic_visits v where v.id = new.clinic_visit_id and v.resident_id = new.resident_id) then
    raise exception 'bill.visit_other_resident';
  end if;
  -- One standing line per receipt. A voided bill's line does not hold it, so a wrong bill can be voided and entered again.
  if new.stock_receipt_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(new.stock_receipt_id::text, 0));
    if exists (select 1 from bill_lines l join bills b on b.id = l.bill_id
                where l.stock_receipt_id = new.stock_receipt_id and l.id <> new.id and b.voided_at is null) then
      raise exception 'bill.receipt_already_billed';
    end if;
  end if;
  -- 0543: a negative price is a discount or a deposit being applied, and nothing else. A negative line of any other type is refused.
  select k.key into v_key from bill_kinds k where k.id = new.kind_id;
  if new.amount < 0 and v_key not in ('discount', 'deposit') then
    raise exception 'bill.negative_line_kind';
  end if;
  -- 0543: a line may name the deposit it settles. Only a Deposit line can, the deposit must be another live bill of this shelter
  -- that holds a positive Deposit line (the money paid up front), never this bill itself.
  if new.deposit_bill_id is not null then
    if v_key is distinct from 'deposit' then
      raise exception 'bill.deposit_link_kind';
    end if;
    select exists (select 1 from bills d join bill_lines dl on dl.bill_id = d.id join bill_kinds dk on dk.id = dl.kind_id
                    where d.id = new.deposit_bill_id and d.shelter_id = new.shelter_id and d.voided_at is null
                      and d.id <> new.bill_id and dk.key = 'deposit' and dl.amount > 0) into v_dep_ok;
    if not v_dep_ok then
      raise exception 'bill.deposit_unknown';
    end if;
  end if;
  if not new.is_unallocated then
    select k.key, p.key into v_key, v_parent from bill_kinds k left join bill_kinds p on p.id = k.parent_id where k.id = new.kind_id;
    if (v_key = 'utilities' or v_parent = 'utilities') and new.premises_id is null then
      raise exception 'bill.utility_needs_property';
    end if;
    if v_key = 'vet_appointment' and new.resident_id is null then
      raise exception 'bill.treatment_needs_animal';
    end if;
  end if;
  return new;
end;
$$;

-- The total rule, 0526's body plus the refund rule. The trigger itself is unchanged.
create or replace function public.bills_total_in_step()
  returns trigger
  language plpgsql
  set search_path = public
as $$
declare
  v_bill uuid;
  v_amount numeric;
  v_sum numeric;
  v_lines integer;
  v_linked integer;
begin
  if tg_table_name = 'bills' then
    v_bill := new.id;
  elsif tg_op = 'DELETE' then
    v_bill := old.bill_id;
  else
    v_bill := new.bill_id;
  end if;
  select amount into v_amount from bills where id = v_bill;
  if not found then
    return null;
  end if;
  select coalesce(sum(amount), 0), count(*), count(deposit_bill_id) into v_sum, v_lines, v_linked from bill_lines where bill_id = v_bill;
  if v_lines = 0 or v_sum <> v_amount then
    raise exception 'bill.lines_not_total';
  end if;
  -- 0543: a total below zero is a refund, and only a bill that settles a deposit may be one. An accidental minus is otherwise
  -- indistinguishable from a refund.
  if v_amount < 0 and v_linked = 0 then
    raise exception 'bill.negative_needs_deposit';
  end if;
  return null;
end;
$$;

-- save_bill(): 0527's body, plus the deposit link on a line.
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
    insert into bills (shelter_id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, date_precision, bill_period, amount, vat_amount, note)
    values (v_shelter, v_supplier, v_location, coalesce((p_bill ->> 'no_name_on_receipt')::boolean, false),
            case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, current_date) end, v_precision,
            nullif(p_bill ->> 'bill_period', '')::date, v_amount, nullif(p_bill ->> 'vat_amount', '')::numeric,
            nullif(btrim(coalesce(p_bill ->> 'note', '')), ''))
    returning id into v_id;
  else
    update bills set
      supplier_id = v_supplier, supplier_location_id = v_location,
      no_name_on_receipt = coalesce((p_bill ->> 'no_name_on_receipt')::boolean, false),
      bill_date = case when v_precision = 'day' then coalesce(nullif(p_bill ->> 'bill_date', '')::date, current_date) end,
      date_precision = v_precision, bill_period = nullif(p_bill ->> 'bill_period', '')::date,
      amount = v_amount, vat_amount = nullif(p_bill ->> 'vat_amount', '')::numeric,
      note = nullif(btrim(coalesce(p_bill ->> 'note', '')), ''), correction_reason = v_reason
    where id = v_id;
    delete from bill_lines where bill_id = v_id;
  end if;

  v_vet_supplier := exists (select 1 from supplier_kinds sk join bill_kinds k on k.id = sk.kind_id
                             where sk.supplier_id = v_supplier and k.key = 'vet_appointment');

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
