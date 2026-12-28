-- consumer: src/app/management/cashflow/page.tsx, src/app/management/cashflow/fixed-outgoings/page.tsx, src/app/management/cashflow/fixed-outgoings/actions.ts
-- #9b0vq t5 (docs/decisions/2026-12-28-cashflow-utilities-from-bills.md). The cashflow forecast estimates each utility from its
-- own bills. Two additive parts:
--   fixed_outgoings.bill_kind_id   the utility a typed line stands for, so the estimate is left out and it is not counted twice.
--   utility_forecast_kinds()       one row per utility cost type with its recent monthly average, asking reports.cashflow.
--                                  It returns totals only, never a bill, so the card forecasts without opening the bills.
-- The average: the last 6 complete months, a bill counted in the month it covers (else the month of its date). Each type's
-- total is divided by the months from its first billed month to the latest month ANY utility was billed, gaps included,
-- so an irregular or late bill is spread and not read as a monthly one. Re-runnable.

alter table public.fixed_outgoings add column if not exists bill_kind_id uuid;
alter table public.fixed_outgoings drop constraint if exists fixed_outgoings_kind_fkey;
alter table public.fixed_outgoings add constraint fixed_outgoings_kind_fkey
  foreign key (bill_kind_id, shelter_id) references public.bill_kinds (id, shelter_id) on delete set null (bill_kind_id);
comment on column public.fixed_outgoings.bill_kind_id is
  'The utility cost type this typed line stands for, or null. While the line applies, the forecast uses it instead of the average from the bills.';

create or replace function public.utility_forecast_kinds()
returns table (kind_id uuid, label text, labels jsonb, is_parent boolean, monthly_average numeric, billed_months integer)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not coalesce((select has_permission('reports.cashflow', 'read')), false) then
    raise exception 'reports.cashflow is needed to read the utility averages' using errcode = '42501';
  end if;

  return query
  with kinds as (
    select k.id, k.label as l, k.labels as ls, (k.key = 'utilities') as parent, k.sort, k.archived_at
      from bill_kinds k left join bill_kinds p on p.id = k.parent_id
     where (k.key = 'utilities' or p.key = 'utilities') and k.shelter_id = current_shelter_id()
  ),
  win as (
    select (date_trunc('month', shelter_date(now())::timestamp) - interval '6 months')::date as f,
           date_trunc('month', shelter_date(now())::timestamp)::date as t
  ),
  lines as (
    select l.kind_id as k, l.amount as amt,
           coalesce(l.covers_month, date_trunc('month', b.bill_date::timestamp)::date,
                    case when b.date_precision = 'month' then b.bill_period end) as m
      from bill_lines l join bills b on b.id = l.bill_id
     where b.voided_at is null and l.amount is not null and l.shelter_id = current_shelter_id()
       and l.kind_id in (select id from kinds)
  ),
  inwin as (select x.k, x.amt, x.m from lines x, win where x.m >= win.f and x.m < win.t),
  frontier as (select max(i.m) as last from inwin i),
  agg as (
    select i.k, sum(i.amt) as total, min(i.m) as first, count(distinct i.m)::int as n from inwin i group by i.k
  )
  select kinds.id, kinds.l, kinds.ls, kinds.parent,
         round(a.total / ((extract(year from age(fr.last, a.first)) * 12 + extract(month from age(fr.last, a.first)))::int + 1), 2),
         coalesce(a.n, 0)
    from kinds
    cross join frontier fr
    left join agg a on a.k = kinds.id
   where a.k is not null or kinds.archived_at is null
   order by kinds.parent desc, kinds.sort, kinds.l;
end;
$$;

revoke all on function public.utility_forecast_kinds() from public, anon;
grant execute on function public.utility_forecast_kinds() to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.utility_forecast_kinds() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
