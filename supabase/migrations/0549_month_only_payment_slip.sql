-- consumer: src/app/management/expenses/export/route.ts
-- #bphfl t9. The Expenses export says whether each bill has a payment slip. expense_report (0542) already returns
-- payment_slip_count, but bills dated only to a month come from expense_month_only, which did not, so the file would have read
-- "no slip" for a bill that has one. This is 0534's function with that one column added at the end. Re-runnable.
drop function if exists public.expense_month_only(date, date);
create or replace function public.expense_month_only(p_from date, p_to date)
  returns table (
    bill_month date, kind_id uuid, kind_label text, parent_label text, bills integer, total numeric,
    row_id uuid, bill_id uuid, supplier_id uuid, supplier_name text, vat_amount numeric, note text, payment_slip_count integer
  )
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.bp, r.k, bk.label, pk.label, 1, r.amt, r.rid, r.bid, r.sid, sp.name, r.vat, r.nt,
         (select count(*)::int from attachments a where a.owner_type = 'bill' and a.owner_id = r.bid and a.purpose = 'payment_slip')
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

revoke all on function public.expense_month_only(date, date) from public, anon;
grant execute on function public.expense_month_only(date, date) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.expense_month_only(date, date) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
