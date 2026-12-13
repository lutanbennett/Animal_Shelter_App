-- consumer: src/app/deliveries/actions.ts, src/app/deliveries/page.tsx
-- #bdsln step 4: receiving stock counts at once and writes no money to the delivery.
--   receive_invoice()      the only way an invoice leaves the receiving screen. A Bills card holder gets the bill at once, anyone
--                          else gets a waiting card (delivery_id, typed prices in prefill) for review.
--   delivery_money()       what /deliveries shows against a delivery, from the bill or the waiting card.
--   item_latest_delivery_cost   reads bill lines (voided bills excluded), then the cost on rows recorded before this.
-- The old money columns and stock_delivery_totals stay, read by the expense report, until step 9. Nothing writes them.
-- String literals carry no semicolon and no double dash (check-migration-grants.mjs). Re-runnable.

-- A receipt deleted as typed wrong must not be held by a bill line, voided or not. The bill's money stands.
alter table public.bill_lines drop constraint if exists bill_lines_stock_receipt_id_fkey;
alter table public.bill_lines add constraint bill_lines_stock_receipt_id_fkey
  foreign key (stock_receipt_id) references public.stock_receipts (id) on delete set null;

-- The price a standing bill line put on a receipt. Null when none. Asks what reading a receipt asks.
create or replace function public.receipt_line_cost(p_receipt uuid)
  returns numeric language sql stable security definer set search_path = public
as $$
  select l.amount from bill_lines l join bills b on b.id = l.bill_id
   where l.stock_receipt_id = p_receipt and b.voided_at is null
     and (is_trusted_caller() or (l.shelter_id = current_shelter_id()
       and ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')))))
   limit 1;
$$;

create or replace view item_latest_delivery_cost
with (security_invoker = true) as
select distinct on (item_kind, coalesce(medication_id, diet_type_id))
       item_kind, medication_id, diet_type_id,
       money / quantity as cost_per_base_unit,
       received_at
  from (select r.*, coalesce(public.receipt_line_cost(r.id), r.cost) as money from stock_receipts r) x
 where money > 0 and quantity > 0 and item_kind <> 'described'
 order by item_kind, coalesce(medication_id, diet_type_id), received_at desc, created_at desc;
revoke insert, update, delete, truncate, references, trigger on item_latest_delivery_cost from authenticated, anon;
grant select on item_latest_delivery_cost to authenticated, service_role;

create or replace function public.delivery_money(p_deliveries uuid[])
  returns table (delivery_id uuid, receipt_id uuid, price numeric, total numeric, state text)
  language sql stable security definer set search_path = public
as $$
  select r.delivery_id, r.id,
         coalesce(l.amount, (select (e ->> 'amount')::numeric from jsonb_array_elements(c.prefill -> 'lines') e
                              where e ->> 'stock_receipt_id' = r.id::text limit 1)),
         coalesce(l.total, c.amount),
         case when l.bill_id is not null then 'billed' when c.id is not null then 'waiting' end
    from stock_receipts r
    left join lateral (select bl.amount, b.id as bill_id, b.amount as total from bill_lines bl join bills b on b.id = bl.bill_id
                        where bl.stock_receipt_id = r.id and b.voided_at is null limit 1) l on true
    left join lateral (select i.id, i.amount, i.prefill from bills_inbox i
                        where i.delivery_id = r.delivery_id and i.bill_id is null and i.rejected_at is null
                        order by i.created_at desc limit 1) c on true
   where r.delivery_id = any (p_deliveries) and r.shelter_id = current_shelter_id()
     and ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')));
$$;

-- p_prices: receipt id to price. Every receipt on the delivery becomes a line, so a later item cannot leave an earlier one out.
-- Returns card, bill and state: none, waiting, billed, over (prices exceed the total) or locked (the bill has been changed).
create or replace function public.receive_invoice(p_delivery uuid, p_amount numeric, p_note text, p_prices jsonb, p_photo boolean)
  returns jsonb language plpgsql security definer set search_path = public
as $$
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
  -- A delivery recorded before this has its money on the old rows, which the expense report still counts. Never bill it again.
  if v_del.amount is not null or exists (select 1 from stock_receipts r where r.delivery_id = p_delivery and r.cost is not null) then
    raise exception 'bill.receive_old_delivery';
  end if;
  v_date := (v_del.received_at at time zone 'Asia/Bangkok')::date;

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
$$;

-- The person who received the goods may add the invoice photo to that card, and nothing else about the queue.
create or replace function public.may_see_bill_card(p_card uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from bills_inbox c
    where c.id = p_card and c.shelter_id = current_shelter_id()
      and ((select has_permission('bills.all'))
        or (c.taken_by = auth.uid() and ((select has_permission('bills.record'))
          or (c.delivery_id is not null and (select has_permission('stock.delivery')))))));
$$;

create or replace function public.bill_card_open(p_card uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from bills_inbox c where c.id = p_card and c.bill_id is null and c.rejected_at is null
    and ((select has_permission('bills.all')) or (select has_permission('bills.record'))
      or (c.delivery_id is not null and (select has_permission('stock.delivery')))));
$$;

-- bill_owner_can(): 0526's, with the delivery activity added to the waiting card. record_attachment() then checks which card.
create or replace function public.bill_owner_can(p_owner_type attachment_owner_type, p_write boolean)
  returns boolean
  language sql
  stable
as $$
  select case p_owner_type::text
    when 'clinic_visit' then coalesce((select has_permission('medical.visits', case when p_write then 'edit' else 'read' end)), false)
    when 'stock_receipt' then coalesce((select has_permission('stock.delivery')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'stock_delivery' then coalesce((select has_permission('stock.delivery')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'bill_inbox' then coalesce((select can_use_bills_inbox()), false) or coalesce((select has_permission('stock.delivery')), false)
    when 'maintenance_bill' then coalesce((select has_permission('maintenance.bills')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'utility_bill' then coalesce((select has_permission('bills.utilities')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'general_bill' then coalesce((select has_permission('bills.general')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    when 'bill' then coalesce((select has_permission('bills.all')), false)
      or (not p_write and coalesce((select has_permission('reports.expenses', 'read')), false))
    else false
  end;
$$;

-- A delivery with no kind is waiting only if it carries money. Deliveries recorded from now on carry none.
create or replace function public.expense_waiting_count()
  returns integer language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return (select count(*)::int from bills_inbox where bill_id is null and rejected_at is null)
       + (select count(*)::int from stock_deliveries where kind_id is null and amount is not null);
end;
$$;

revoke all on function public.receipt_line_cost(uuid) from public, anon;
grant execute on function public.receipt_line_cost(uuid) to authenticated, service_role;
revoke all on function public.delivery_money(uuid[]) from public, anon;
grant execute on function public.delivery_money(uuid[]) to authenticated, service_role;
revoke all on function public.receive_invoice(uuid, numeric, text, jsonb, boolean) from public, anon;
grant execute on function public.receive_invoice(uuid, numeric, text, jsonb, boolean) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.receipt_line_cost(uuid) owner to rls_definer;
    alter function public.delivery_money(uuid[]) owner to rls_definer;
    alter function public.receive_invoice(uuid, numeric, text, jsonb, boolean) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
