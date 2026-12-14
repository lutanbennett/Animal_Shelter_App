-- consumer: src/app/management/expenses/page.tsx, src/app/management/expenses/export/route.ts
-- #expac t7 and #bphfl t1: expense_report fast at a real year's volume, and a bill with no receipt of its own shows its vet visit's invoice.
-- docs/decisions/2026-12-14-expense-report-fix.md.
--   WHY IT TIMED OUT (measured on UAT, 977 bills, 374 attachments): 0534 found each row's receipt with two correlated
--   subqueries comparing attachments.owner_type::text, a cast that keeps attachments_owner_idx out of use. So each of the
--   485 rows scanned attachments twice, checking the per-shelter policy on every attachment row it passed: 6.0 s as a
--   signed-in login against an 8 s limit, while the same SQL as the superuser ran in 28 ms.
--   THE FIX: the receipts are read ONCE, grouped by owner, and joined on. Same signature, same columns, same rows, same
--   card check. No new index: the scan is now once per call, not once per row.
--   THE FALL-THROUGH: a bill row whose bill has no attachment of its own takes the invoice (purpose bill) filed on the
--   clinic visit its lines name, which is what loadBillPhotos reads for the visit page. Nothing is moved or copied. A
--   clinic_visit row (an old typed cost) still claims no receipt, as in 0534.
-- Re-runnable. String literals carry no semicolon and no double dash.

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
  ),
  own as (
    -- Every receipt filed on a bill-shaped record, read once. Compared as the enum, so the owner index can serve it.
    select a.owner_type::text as ot, a.owner_id as oid, count(*)::int as n,
           (array_agg(a.drive_file_id order by a.uploaded_at, a.id))[1] as fid
      from attachments a
     where a.owner_type in ('utility_bill', 'general_bill', 'bill', 'maintenance_bill', 'stock_delivery', 'stock_receipt')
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
         case when x.src = 'clinic_visit' then null::text
              else coalesce(o.fid, case when x.src = 'bill' then v.fid end) end,
         case when x.src = 'clinic_visit' then 0
              else coalesce(o.n, case when x.src = 'bill' then v.n end, 0) end,
         x.bid, x.sid, sp.name, x.vat
    from rows x
    left join own o on o.ot = x.src and o.oid = x.bid
    left join visit_invoice v on x.src = 'bill' and v.bid = x.bid
    left join bill_kinds bk on bk.id = x.k
    left join bill_kinds pk on pk.id = bk.parent_id
    left join suppliers sp on sp.id = x.sid
   where x.amt is not null
     and (x.k is not null or x.src = 'clinic_visit')
     and x.d >= p_from and x.d <= p_to
   order by x.d desc, x.rid;
end;
$$;

revoke all on function public.expense_report(date, date) from public, anon;
grant execute on function public.expense_report(date, date) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.expense_report(date, date) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
