-- consumer: src/app/management/expenses/page.tsx
-- Expense report: count bills whose date is only a month, a year or unreadable (#bdate).
create or replace function public.expense_less_precise(p_from date, p_to date)
  returns table (date_precision text, bills integer, total numeric)
  language plpgsql stable security definer set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.expenses', 'read')), false) then
    raise exception 'reports.expenses is needed to read the expense report' using errcode = '42501';
  end if;
  return query
  select r.p, count(*)::int, coalesce(sum(r.amt), 0)
    from (
      select u.date_precision as p, u.bill_period as bp, u.amount as amt, u.kind_id as k from utility_bills u where u.bill_date is null
      union all
      select g.date_precision, g.bill_period, g.amount, g.kind_id from general_bills g where g.bill_date is null
    ) r
   where r.amt is not null and r.k is not null
     and (r.p = 'none' or (r.bp >= p_from and r.bp <= p_to))
   group by r.p order by r.p;
end;
$$;
revoke all on function public.expense_less_precise(date, date) from public, anon;
grant execute on function public.expense_less_precise(date, date) to authenticated, service_role;
-- Owned by rls_definer like expense_report: postgres has BYPASSRLS and would skip every shelter policy (tenancy rule 2).
alter function public.expense_less_precise(date, date) owner to rls_definer;
