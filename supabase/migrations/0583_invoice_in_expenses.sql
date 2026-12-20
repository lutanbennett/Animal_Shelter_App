-- consumer: src/lib/bills/expense-lines.ts, src/app/management/expenses/export/route.ts, src/app/management/tax-pack/export/route.ts
-- #invex t1: expense_report and expense_month_only return the bill's invoice number as a new LAST column, so the Expenses file and the
-- tax pack can carry it. Bodies are expense_report's from 0558 (which dropped the stock and visit money) and expense_month_only's from 0551, unchanged but for the number; the card each asks (reports.expenses, read) is unchanged.
-- A changed return type needs a drop, which loses the owner and the grants, so both are put back below, exactly as 0539 and 0549 had them.
-- expense_less_precise returns totals, not bills, so it has no number to return and is not touched.
drop function if exists public.expense_report(date, date);
drop function if exists public.expense_month_only(date, date);

CREATE OR REPLACE FUNCTION public.expense_report(p_from date, p_to date)
 RETURNS TABLE(source text, row_id uuid, bill_date date, kind_id uuid, kind_label text, parent_label text, amount numeric, covers_month date, note text, receipt_file_id text, receipt_count integer, bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, payment_slip_count integer, invoice_number text)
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
           coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end) as vat, b.invoice_number as inv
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
         x.bid, x.sid, sp.name, x.vat, coalesce(o.slips, 0), x.inv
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

CREATE OR REPLACE FUNCTION public.expense_month_only(p_from date, p_to date)
 RETURNS TABLE(bill_month date, kind_id uuid, kind_label text, parent_label text, bills integer, total numeric, row_id uuid, bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, note text, payment_slip_count integer, invoice_number text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.bp, r.k, bk.label, pk.label, 1, r.amt, r.rid, r.bid, r.sid, sp.name, r.vat, r.nt,
         (select count(*)::int from attachments a where a.owner_type = 'bill' and a.owner_id = r.bid and a.purpose = 'payment_slip'), r.inv
    from (
      select l.id as rid, b.id as bid, b.bill_period as bp, l.amount as amt, l.kind_id as k, b.supplier_id as sid,
             coalesce(l.vat_amount, case when (select count(*) from bill_lines n where n.bill_id = b.id) = 1 then b.vat_amount end) as vat,
             coalesce(l.description, b.note) as nt, b.invoice_number as inv
        from bill_lines l join bills b on b.id = l.bill_id
       where b.bill_date is null and b.date_precision = 'month' and b.voided_at is null
    ) r
    left join bill_kinds bk on bk.id = r.k
    left join bill_kinds pk on pk.id = bk.parent_id
    left join suppliers sp on sp.id = r.sid
   where r.amt is not null and r.k is not null and r.bp >= p_from and r.bp <= p_to
   order by r.bp desc, bk.label, r.rid;
end;
$function$;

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
