-- consumer: src/app/management/expenses/page.tsx
-- Expense report: bills dated only to a month are counted IN that month, by type, so the page can flag them (#bdate task 5).
-- 0514 returns one total per precision; this returns the month-only bills per month and type. Year-only and unreadable stay in 0514.
create or replace function public.expense_month_only(p_from date, p_to date)
  returns table (bill_month date, kind_id uuid, kind_label text, parent_label text, bills integer, total numeric)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.bp, r.k, bk.label, pk.label, count(*)::int, coalesce(sum(r.amt), 0)
    from (
      select u.bill_period as bp, u.amount as amt, u.kind_id as k from utility_bills u where u.bill_date is null and u.date_precision = 'month'
      union all
      select g.bill_period, g.amount, g.kind_id from general_bills g where g.bill_date is null and g.date_precision = 'month'
    ) r
    left join bill_kinds bk on bk.id = r.k
    left join bill_kinds pk on pk.id = bk.parent_id
   where r.amt is not null and r.k is not null and r.bp >= p_from and r.bp <= p_to
   group by r.bp, r.k, bk.label, pk.label
   order by r.bp desc, bk.label;
end;
$$;
revoke all on function public.expense_month_only(date, date) from public, anon;
grant execute on function public.expense_month_only(date, date) to authenticated, service_role;
-- Owned by rls_definer like expense_report and expense_less_precise: postgres has BYPASSRLS and would skip every shelter policy.
alter function public.expense_month_only(date, date) owner to rls_definer;
