-- consumer: src/app/management/expenses/page.tsx, src/app/management/expenses/export/route.ts
-- #bdsln step 7 and #expac t4: the expense report carries the bill, its supplier and its VAT, one row per bill line.
-- docs/decisions/2026-12-13-bill-expenses-lines.md. A changed return type needs a drop, so grants and the owner are set again.
--   expense_report      the same rows and figures as 0533, plus bill_id, supplier_id, supplier_name, vat_amount.
--   expense_month_only  was one total per month and type. Now one row per line or old bill, with its supplier.
-- Old tables are still read (step 9 moves them). String literals carry no semicolon and no double dash. Re-runnable.

drop function if exists public.expense_report(date, date);
create or replace function public.expense_report(p_from date, p_to date)
  returns table (
    source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric,
    covers_month date, note text, receipt_file_id text, receipt_count integer,
    bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;

  return query
  with rows as (
    select 'utility_bill'::text as src, u.id as rid, u.bill_date as d, u.kind_id as k, u.amount as amt, u.covers_month as cm, u.note as nt, u.id as bid, null::uuid as sid, u.vat_amount as vat
      from utility_bills u where u.voided_at is null
    union all
    select 'general_bill', g.id, g.bill_date, g.kind_id, g.amount, null::date, g.note, g.id, null::uuid, g.vat_amount
      from general_bills g where g.voided_at is null
    union all
    select 'bill', l.id, b.bill_date, l.kind_id, l.amount, l.covers_month, coalesce(l.description, b.note), b.id, b.supplier_id,
           coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end)
      from bill_lines l join bills b on b.id = l.bill_id
     where b.voided_at is null
    union all
    select 'maintenance_bill', m.id, m.bill_date, (select bk.id from bill_kinds bk where bk.key = 'maintenance'), m.amount, null::date, m.note, m.id, null::uuid, null::numeric
      from maintenance_bills m
    union all
    select 'stock_delivery', s.id, coalesce(s.bill_date, (s.received_at at time zone 'Asia/Bangkok')::date), s.kind_id, s.amount, null::date, s.note, s.id, s.supplier_id, null::numeric
      from stock_deliveries s
    union all
    select 'stock_receipt', r.id, (r.received_at at time zone 'Asia/Bangkok')::date,
           (select bk.id from bill_kinds bk where bk.key = case r.item_kind when 'medication' then 'medicine' else 'food' end),
           r.cost, null::date, r.note, r.id, r.supplier_id, null::numeric
      from stock_receipts r
     where r.delivery_id is null and r.cost is not null
    union all
    select 'clinic_visit', v.id, (v.appointment_date at time zone 'Asia/Bangkok')::date, null::uuid, v.cost, null::date, null::text, v.id, null::uuid, null::numeric
      from clinic_visits v
     where v.archived_at is null and v.status <> 'cancelled' and v.cost is not null
       -- #bdsln step 6: once a standing priced bill line names the visit, the line is the money and the typed cost is not.
       and not exists (select 1 from bill_lines bl join bills bb on bb.id = bl.bill_id
                        where bl.clinic_visit_id = v.id and bl.amount is not null and bb.voided_at is null)
  )
  select x.src, x.rid, x.d, x.k, bk.label, pk.label, x.amt, x.cm, x.nt,
         case when x.src = 'clinic_visit' then null::text
              else (select a.drive_file_id from attachments a where a.owner_type::text = x.src and a.owner_id = coalesce((select bl.bill_id from bill_lines bl where x.src = 'bill' and bl.id = x.rid), x.rid) order by a.uploaded_at limit 1) end,
         case when x.src = 'clinic_visit' then 0
              else (select count(*)::int from attachments a where a.owner_type::text = x.src and a.owner_id = coalesce((select bl.bill_id from bill_lines bl where x.src = 'bill' and bl.id = x.rid), x.rid)) end,
         x.bid, x.sid, sp.name, x.vat
    from rows x
    left join bill_kinds bk on bk.id = x.k
    left join bill_kinds pk on pk.id = bk.parent_id
    left join suppliers sp on sp.id = x.sid
   where x.amt is not null
     and (x.k is not null or x.src = 'clinic_visit')
     and x.d >= p_from and x.d <= p_to
   order by x.d desc, x.rid;
end;
$$;

drop function if exists public.expense_month_only(date, date);
create or replace function public.expense_month_only(p_from date, p_to date)
  returns table (
    bill_month date, kind_id uuid, kind_label text, parent_label text, bills integer, total numeric,
    row_id uuid, bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, note text
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.bp, r.k, bk.label, pk.label, 1, r.amt, r.rid, r.bid, r.sid, sp.name, r.vat, r.nt
    from (
      select u.id as rid, u.id as bid, u.bill_period as bp, u.amount as amt, u.kind_id as k, null::uuid as sid, u.vat_amount as vat, u.note as nt
        from utility_bills u where u.bill_date is null and u.date_precision = 'month' and u.voided_at is null
      union all
      select g.id, g.id, g.bill_period, g.amount, g.kind_id, null::uuid, g.vat_amount, g.note
        from general_bills g where g.bill_date is null and g.date_precision = 'month' and g.voided_at is null
      union all
      select l.id, b.id, b.bill_period, l.amount, l.kind_id, b.supplier_id,
             coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end),
             coalesce(l.description, b.note)
        from bill_lines l join bills b on b.id = l.bill_id
       where b.bill_date is null and b.date_precision = 'month' and b.voided_at is null
    ) r
    left join bill_kinds bk on bk.id = r.k
    left join bill_kinds pk on pk.id = bk.parent_id
    left join suppliers sp on sp.id = r.sid
   where r.amt is not null and r.k is not null and r.bp >= p_from and r.bp <= p_to
   order by r.bp desc, bk.label, r.rid;
end;
$$;

revoke all on function public.expense_report(date, date) from public, anon;
grant execute on function public.expense_report(date, date) to authenticated, service_role;
revoke all on function public.expense_month_only(date, date) from public, anon;
grant execute on function public.expense_month_only(date, date) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.expense_report(date, date) owner to rls_definer;
    alter function public.expense_month_only(date, date) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
