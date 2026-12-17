-- consumer: src/lib/clinics/visit-cost.ts, src/lib/management/receipts-server.ts, src/app/deliveries/page.tsx, src/app/management/dashboard/page.tsx, src/app/management/cashflow/page.tsx
--
-- #bdsln t17: retire the three old money columns (stock_deliveries.amount, stock_receipts.cost, clinic_visits.cost). All money is on bill
-- lines. A visit still carrying a typed cost with no bill line gets a bill first (the trial sample must stay whole: Lutan, 2026-12-17), dated
-- the visit's day, so the expense totals do not move. Stock money has no visit to hang a bill on, so any left REFUSES the file.
-- Re-runnable: the move runs only while clinic_visits.cost exists, and skips a visit a standing priced line already names.
-- Apply to a database only with the app half: the previous release reads the dropped columns.
-- TO UNDO: there is no down-migration for the values; the bills written here hold them.

do $$
declare r record; v_bill uuid; v_line uuid; v_kind uuid; v_day date;
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stock_deliveries' and column_name = 'amount') then
    if exists (select 1 from public.stock_deliveries where amount is not null) then
      raise exception '0558: a delivery still holds money in stock_deliveries.amount; enter it as a bill first';
    end if;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stock_receipts' and column_name = 'cost') then
    if exists (select 1 from public.stock_receipts where cost is not null) then
      raise exception '0558: a receipt still holds money in stock_receipts.cost; enter it as a bill first';
    end if;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'clinic_visits' and column_name = 'cost') then
    for r in execute $q$
      select v.id, v.shelter_id, v.resident_id, v.appointment_date, v.reason, v.cost,
             exists (select 1 from public.trial_sample_rows t where t.shelter_id = v.shelter_id and t.table_name = 'clinic_visits' and t.row_id = '(' || v.id || ')') as is_sample
        from public.clinic_visits v
       where v.cost is not null and v.archived_at is null and v.status <> 'cancelled'
         and not exists (select 1 from public.bill_lines l join public.bills b on b.id = l.bill_id
                          where l.clinic_visit_id = v.id and l.amount is not null and b.voided_at is null)
    $q$ loop
      select k.id into v_kind from public.bill_kinds k where k.shelter_id = r.shelter_id and k.key in ('vet_appointment', 'unallocated')
       order by (k.key = 'vet_appointment') desc limit 1;
      if v_kind is null then
        raise exception '0558: shelter % has no vet or unallocated bill type', r.shelter_id;
      end if;
      v_bill := gen_random_uuid(); v_line := gen_random_uuid();
      v_day := (r.appointment_date at time zone 'Asia/Bangkok')::date;
      insert into public.bills (id, shelter_id, no_name_on_receipt, bill_date, amount, note)
        values (v_bill, r.shelter_id, true, v_day, r.cost, case when r.is_sample then 'Sample vet bill' else 'Moved from the visit''s typed cost' end);
      insert into public.bill_lines (id, shelter_id, bill_id, position, kind_id, description, amount, resident_id, clinic_visit_id)
        values (v_line, r.shelter_id, v_bill, 1, v_kind, r.reason, r.cost, r.resident_id, r.id);
      -- A sample visit's bill is sample too, so "clear the sample" takes it with it.
      if r.is_sample then
        insert into public.trial_sample_rows (shelter_id, table_name, row_id)
          values (r.shelter_id, 'bills', '(' || v_bill || ')'), (r.shelter_id, 'bill_lines', '(' || v_line || ')');
      end if;
    end loop;
  end if;
end $$;


CREATE OR REPLACE FUNCTION public.expense_report(p_from date, p_to date)
 RETURNS TABLE(source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric, covers_month date, note text, receipt_file_id text, receipt_count integer, bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, payment_slip_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;

  return query
  with rows as (
    select 'bill'::text as src, l.id as rid, b.bill_date as d, l.kind_id as k, l.amount as amt, l.covers_month as cm, coalesce(l.description, b.note) as nt, b.id as bid, b.supplier_id as sid,
           coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end) as vat
      from bill_lines l join bills b on b.id = l.bill_id
     where b.voided_at is null
  ),
  own as (
    -- Every receipt filed on a bill-shaped record, read once. Compared as the enum, so the owner index can serve it.
    select a.owner_type::text as ot, a.owner_id as oid, count(*) filter (where a.purpose = 'bill')::int as n,
           count(*) filter (where a.purpose = 'payment_slip')::int as slips,
           (array_agg(a.drive_file_id order by a.uploaded_at, a.id) filter (where a.purpose = 'bill'))[1] as fid
      from attachments a
     where a.owner_type = 'bill'
     group by a.owner_type, a.owner_id
  ),
  visit_invoice as (
    -- #bphfl t1: the invoices on the clinic visits a bill's lines name, each counted once however many lines name it.
    select vi.bill_id as bid, count(*)::int as n, (array_agg(vi.drive_file_id order by vi.uploaded_at, vi.aid))[1] as fid
      from (select distinct bl.bill_id, a.id as aid, a.drive_file_id, a.uploaded_at
              from bill_lines bl
              join attachments a on a.owner_type = 'clinic_visit' and a.owner_id = bl.clinic_visit_id and a.purpose = 'bill'
             where bl.clinic_visit_id is not null) vi
     group by vi.bill_id
  )
  select x.src, x.rid, x.d, x.k, bk.label, pk.label, x.amt, x.cm, x.nt,
         coalesce(o.fid, v.fid),
         coalesce(o.n, v.n, 0),
         x.bid, x.sid, sp.name, x.vat, coalesce(o.slips, 0)
    from rows x
    left join own o on o.ot = x.src and o.oid = x.bid
    left join visit_invoice v on v.bid = x.bid
    left join bill_kinds bk on bk.id = x.k
    left join bill_kinds pk on pk.id = bk.parent_id
    left join suppliers sp on sp.id = x.sid
   where x.amt is not null
     and x.k is not null
     and x.d >= p_from and x.d <= p_to
   order by x.d desc, x.rid;
end;
$function$;

CREATE OR REPLACE FUNCTION public.expense_waiting_count()
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return (select count(*)::int from bills_inbox where bill_id is null and rejected_at is null);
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
$function$;

create or replace function public.clinic_visit_costs(p_visits uuid[])
returns table (visit_id uuid, cost numeric)
language sql stable security definer set search_path to 'public'
as $function$
  select v.id, l.total
    from clinic_visits v
    cross join lateral (
      select sum(bl.amount) as total from bill_lines bl join bills b on b.id = bl.bill_id
       where bl.clinic_visit_id = v.id and bl.amount is not null and b.voided_at is null
    ) l
   where (select has_permission('medical.visits', 'read')) and v.shelter_id = current_shelter_id() and v.id = any (p_visits)
$function$;

CREATE OR REPLACE FUNCTION public.cashflow_forecast(p_from date, p_to date)
 RETURNS TABLE(category text, month date, amount numeric, basis text, missing_prices bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with months as (
    -- One row per calendar month the window touches, each carrying the
    -- window's slice of that month. A 30-day window starting mid-month
    -- gives two rows, each covering only the days actually asked for, so
    -- the columns add up to the window total rather than to two whole
    -- months.
    select
      m::date as month,                                   -- month starts are plain dates, no instant involved
      greatest(p_from, m::date) as win_from,
      least(p_to, (m + interval '1 month - 1 day')::date) as win_to
    from generate_series(
      date_trunc('month', p_from::timestamp),
      date_trunc('month', p_to::timestamp),
      interval '1 month'
    ) as m
  ),

  -- FOOD — diet_forecast returns baht per diet type, priced (0211) at the latest priced
  -- delivery, else diet_types.cost_per_unit.
  --
  -- That column is `not null default 0` and the Management → Diets form
  -- says "Leave 0 until you have a price", so for food a zero price *is*
  -- the unpriced state. A diet residents are actually eating with a cost
  -- of 0 therefore counts as a missing price rather than as free food.
  food as (
    select
      mo.month,
      coalesce(sum(f.cost), 0) as amount,
      count(*) filter (
        where f.diet_type_id is not null
          and coalesce(f.quantity, 0) > 0
          and coalesce(f.cost, 0) = 0
      ) as missing
    from months mo
    left join lateral diet_forecast(mo.win_from, mo.win_to) f on true
    group by mo.month
  ),

  -- MEDICATION — medication_forecast (0044) returns quantity in dose_unit;
  -- 0071's medication.cost_per_unit is priced per dose_unit precisely so it
  -- multiplies straight through without this needing to know pack sizes.
  medication_costs as (
    select
      mo.month,
      coalesce(sum(mf.quantity * coalesce(lc.cost_per_base_unit, m.cost_per_unit)), 0) as amount,
      count(*) filter (
        where mf.medication_id is not null
          and coalesce(mf.quantity, 0) > 0
          and coalesce(lc.cost_per_base_unit, m.cost_per_unit) is null
      ) as missing
    from months mo
    left join lateral medication_forecast(mo.win_from, mo.win_to) mf on true
    left join medication m on m.id = mf.medication_id
    left join item_latest_delivery_cost lc on lc.item_kind = 'medication' and lc.medication_id = mf.medication_id
    group by mo.month
  ),

  -- IMMUNIZATION — every dose falling due in the window times 0071's per-dose cost.
  -- immunization_due_dates (above) steps interval_months forward from the last dose, so a
  -- window longer than the interval counts the second and third dose too (0183; before it
  -- only the next one was counted). A resident who never had the vaccine is not forecast.
  immunization as (
    select
      mo.month,
      coalesce(sum(it.cost), 0) as amount,
      count(*) filter (
        where d.immunization_type_id is not null and it.cost is null
      ) as missing
    from months mo
    left join immunization_due_dates(mo.win_from, mo.win_to) d on true
    left join immunization_types it on it.id = d.immunization_type_id
    group by mo.month
  ),

  -- CLINIC — clinic visits already booked, at the flat typical-visit estimate held
  -- in site_content (0071), except where the invoice has already arrived
  -- and its bill lines hold the real figure.
  --
  -- `visits` and `invoiced` are carried out of here only to decide `basis`:
  -- a month where every booked visit is already invoiced reports `actual`,
  -- anything else `estimated`. Mixed months read `estimated` on purpose —
  -- the weaker of the two is the honest label for a total.
  clinic_estimate as (
    select clinic_visit_estimate from site_content where id limit 1
  ),
  clinic as (
    select
      mo.month,
      -- The `filter` is load-bearing. months is LEFT JOINed to
      -- clinic_visits so a month with nothing booked still produces a
      -- row, and in that row va.* is all null — at which point
      -- coalesce(va.cost, estimate) happily returns the estimate and the
      -- month is charged for a visit that does not exist. Counting only
      -- rows that matched an appointment is what makes an empty month
      -- cost zero. (Found 2026-09-23: every month past the two booked
      -- visits was reading ฿800.)
      coalesce(
        sum(coalesce(va.cost, e.clinic_visit_estimate)) filter (where va.id is not null),
        0
      ) as amount,
      count(*) filter (
        where va.id is not null and va.cost is null and e.clinic_visit_estimate is null
      ) as missing,
      count(*) filter (where va.id is not null) as visits,
      count(*) filter (where va.id is not null and va.cost is not null) as invoiced
    from months mo
    cross join clinic_estimate e
    left join (
      select cv.id, cv.status, cv.archived_at, cv.appointment_date, c.cost
        from clinic_visits cv
        left join lateral clinic_visit_costs(array[cv.id]) c on true
    ) va
      on va.status = 'scheduled'
     -- 0124: an archived visit is a deleted one, so it costs nothing.
     and va.archived_at is null
     -- 0183: the shelter's calendar day, not the UTC date.
     and shelter_date(va.appointment_date) between mo.win_from and mo.win_to
    group by mo.month
  ),

  -- MAINTENANCE — the only figure that was already money. Open jobs with a
  -- due date in the window, at estimated_cost; actual_cost is what a
  -- finished job turned out to cost and is history, not forecast. A job
  -- with no due date is not forecast at all, because it has no month to
  -- sit in.
  --
  -- "Open" is everything but 'Completed' — Blocked included, because a
  -- blocked job is still money the shelter expects to spend. Note the
  -- status is 'Completed', not 'Done': 0033 renamed both that value and
  -- 'To Do' after 0001 created them (see src/lib/maintenance/status.ts).
  maint as (
    select
      mo.month,
      coalesce(sum(j.estimated_cost), 0) as amount,
      count(*) filter (where j.id is not null and j.estimated_cost is null) as missing
    from months mo
    left join maintenance j
      on j.status <> 'Completed'
     and j.due_date between mo.win_from and mo.win_to
    group by mo.month
  )

  select 'food'::text, month, amount, 'priced'::text, missing from food
  union all
  select 'medication', month, amount, 'priced', missing from medication_costs
  union all
  select 'immunization', month, amount, 'priced', missing from immunization
  union all
  select
    'clinic',
    month,
    amount,
    case when visits > 0 and invoiced = visits then 'actual' else 'estimated' end,
    missing
  from clinic
  union all
  select 'maintenance', month, amount, 'estimated', missing from maint
  order by 2, 1;
$function$;

CREATE OR REPLACE FUNCTION public.trial_seed_sample_core(p_shelter uuid, p_content jsonb, p_skip text[])
 RETURNS TABLE(t text, n integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_hdr text; v_zone uuid := gen_random_uuid(); v_encl jsonb := '{}'; v_res jsonb := '{}'; v_con jsonb := '{}';
  e jsonb; r jsonb; c jsonb; w jsonb; v jsonb; d jsonb; tb record; v_cols text; v_visit uuid; v_bill uuid; v_kind uuid; v_day date; v_cost numeric;
begin
  -- A product administrator at aal2, or a trusted caller (the operator script through the Management API).
  if not public.is_trusted_caller() then
    if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
    if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  end if;
  if not exists (select 1 from public.shelters where id = p_shelter and is_trial) then raise exception 'not a trial shelter' using errcode = '22023'; end if;
  if exists (select 1 from public.trial_sample_rows where shelter_id = p_shelter) then raise exception 'this shelter already has sample rows recorded' using errcode = '22023'; end if;

  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);

  insert into public.zones (id, name, name_th, shelter_id) values (v_zone, p_content->'zone'->>'name', p_content->'zone'->>'name_th', p_shelter);
  for e in select * from jsonb_array_elements(p_content->'enclosures') loop
    v_encl := v_encl || jsonb_build_object(e->>'ref', gen_random_uuid());
    insert into public.enclosures (id, name, zone_id, capacity, shelter_id)
      values ((v_encl->>(e->>'ref'))::uuid, e->>'name', v_zone, (e->>'capacity')::int, p_shelter);
  end loop;
  for r in select * from jsonb_array_elements(p_content->'residents') loop
    v_res := v_res || jsonb_build_object(r->>'ref', gen_random_uuid());
    insert into public.residents (id, name, species, breed, sex, estimated_age_years, age_estimated_on, intake_date, bio, hook_line, ideal_home,
        size, energy_level, good_with_dogs, good_with_cats, good_with_children, colour, is_desexed, ready_for_adoption, shelter_id)
      values ((v_res->>(r->>'ref'))::uuid, r->>'name', r->>'species', r->>'breed', r->>'sex', (r->>'age')::numeric, current_date,
        current_date - (r->>'days')::int, r->>'bio', r->>'hook', r->>'home', (r->>'size')::public.resident_size, (r->>'energy')::public.energy_level, (r->>'dogs')::public.compatibility,
        (r->>'cats')::public.compatibility, (r->>'kids')::public.compatibility,
        r->>'colour', (r->>'desexed')::boolean, (r->>'ready')::boolean, p_shelter);
    insert into public.placement_history (resident_id, placement_type, start_date, zone_id, enclosure_id, shelter_id)
      values ((v_res->>(r->>'ref'))::uuid, 'Intake'::public.placement_type, (current_date - (r->>'days')::int)::timestamptz, v_zone, (v_encl->>(r->>'encl'))::uuid, p_shelter);
    for w in select * from jsonb_array_elements(r->'weights') loop
      insert into public.weight (resident_id, date, weight_kg, shelter_id)
        values ((v_res->>(r->>'ref'))::uuid, current_date - (w->>0)::int, (w->>1)::numeric, p_shelter);
    end loop;
  end loop;
  for c in select * from jsonb_array_elements(p_content->'contacts') loop
    v_con := v_con || jsonb_build_object(c->>'ref', gen_random_uuid());
    insert into public.contacts (id, name, type, phone, notes, shelter_id)
      values ((v_con->>(c->>'ref'))::uuid, c->>'name', (c->>'type')::public.contact_type, c->>'phone', c->>'notes', p_shelter);
  end loop;
  for v in select * from jsonb_array_elements(p_content->'visits') loop
    v_visit := gen_random_uuid();
    insert into public.clinic_visits (id, resident_id, appointment_date, reason, status, on_site, shelter_id)
      values (v_visit, (v_res->>(v->>0))::uuid, (current_date + (v->>1)::int)::timestamptz + interval '10 hours', v->>2, (v->>3)::public.appointment_status,
        true, p_shelter);
    -- A sample visit's cost is a sample bill with one vet line naming the animal and the visit (#bdsln t17).
    if jsonb_typeof(v->4) = 'number' then
      v_cost := (v->>4)::numeric; v_bill := gen_random_uuid(); v_day := current_date + (v->>1)::int;
      select k.id into v_kind from public.bill_kinds k where k.shelter_id = p_shelter and k.key in ('vet_appointment', 'unallocated')
       order by (k.key = 'vet_appointment') desc limit 1;
      insert into public.bills (id, shelter_id, no_name_on_receipt, bill_date, amount, note)
        values (v_bill, p_shelter, true, v_day, v_cost, 'Sample vet bill');
      insert into public.bill_lines (shelter_id, bill_id, position, kind_id, description, amount, resident_id, clinic_visit_id)
        values (p_shelter, v_bill, 1, v_kind, v->>2, v_cost, (v_res->>(v->>0))::uuid, v_visit);
    end if;
  end loop;
  for d in select * from jsonb_array_elements(p_content->'donations') loop
    insert into public.donations (received_on, donor_name, method, note, designation, designation_resident_id, contact_id, shelter_id)
      values (current_date - (d->>0)::int, d->>1, d->>2, d->>3, d->>4,
        case when jsonb_typeof(d->5) = 'string' then (v_res->>(d->>5))::uuid end,
        case when d->>1 = 'Sample Pet Supplies' then (v_con->>'vendor')::uuid end, p_shelter);
  end loop;

  -- Record every content row now in this shelter (a new sandpit held none): every scoped table with a primary key that is not on
  -- the keep side of the line (p_skip = KEEP_TABLES + NEVER_WIPED, passed by the caller from scripts/lib).
  for tb in
    select c.oid, c.relname::text rel from pg_class c
      join pg_attribute s on s.attrelid = c.oid and s.attname = 'shelter_id' and not s.attisdropped
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname::text <> all (coalesce(p_skip, '{}'))
  loop
    select string_agg(format('x.%I', a.attname), ', ' order by k.ord) into v_cols
      from pg_index i cross join unnest(i.indkey) with ordinality as k(attnum, ord)
      join pg_attribute a on a.attrelid = tb.oid and a.attnum = k.attnum where i.indrelid = tb.oid and i.indisprimary;
    if v_cols is null then continue; end if;
    execute format('insert into public.trial_sample_rows (shelter_id, table_name, row_id) select %L, %L, (row(%s))::text from public.%I x where x.shelter_id = %L',
      p_shelter, tb.rel, v_cols, tb.rel, p_shelter);
  end loop;
  -- the physical sample rows (zone, enclosures) are on the keep side but are sample: registered by id
  insert into public.trial_sample_rows (shelter_id, table_name, row_id) values (p_shelter, 'zones', '(' || v_zone || ')');
  insert into public.trial_sample_rows (shelter_id, table_name, row_id)
    select p_shelter, 'enclosures', '(' || x.value || ')' from jsonb_each_text(v_encl) x;

  perform set_config('request.headers', coalesce(v_hdr, ''), true);
  return query select s.table_name::text, count(*)::int from public.trial_sample_rows s where s.shelter_id = p_shelter group by 1 order by 1;
end;
$function$;

-- The view selected r.*, so it is dropped and made again without the column.
drop view if exists public.item_latest_delivery_cost;
create view public.item_latest_delivery_cost with (security_invoker = true) as
  select distinct on (item_kind, coalesce(medication_id, diet_type_id))
         item_kind, medication_id, diet_type_id, money / quantity as cost_per_base_unit, received_at
    from (select r.item_kind, r.medication_id, r.diet_type_id, r.quantity, r.received_at, r.created_at, public.receipt_line_cost(r.id) as money
            from public.stock_receipts r) x
   where money > 0 and quantity > 0 and item_kind <> 'described'
   order by item_kind, coalesce(medication_id, diet_type_id), received_at desc, created_at desc;
revoke all on public.item_latest_delivery_cost from anon, authenticated;
grant select, maintain on public.item_latest_delivery_cost to authenticated;
grant all on public.item_latest_delivery_cost to service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.item_latest_delivery_cost to rls_definer;
  end if;
end $$;
drop view if exists public.stock_delivery_totals;

drop trigger if exists clinic_visits_no_typed_cost on public.clinic_visits;
drop function if exists public.clinic_visits_no_typed_cost();

create or replace function public.stock_receipts_cost_only()
returns trigger language plpgsql set search_path to 'public'
as $function$
declare v_open text[] := case when old.item_kind = 'described'
                              then array['promoted_medication_id', 'promoted_diet_type_id'] else array[]::text[] end;
begin
  if (to_jsonb(new) - v_open) is distinct from (to_jsonb(old) - v_open) then
    raise exception 'A delivery cannot be edited: delete it and record it again.' using errcode = '42501';
  end if;
  return new;
end;
$function$;

alter table public.clinic_visits drop column if exists cost;
alter table public.stock_receipts drop column if exists cost;
alter table public.stock_deliveries drop column if exists amount;
notify pgrst, 'reload schema';

