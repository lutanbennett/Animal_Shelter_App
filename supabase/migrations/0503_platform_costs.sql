-- consumer: src/lib/site/spending.ts, src/app/platform/spending/page.tsx, src/app/platform/content/spending/page.tsx, src/app/platform/content/spending/actions.ts
--
-- #cstrn: the PROJECT's own costs (not a shelter's) as a small ledger, so the public page adds itself up. docs/decisions/2026-12-08-spending-tally.md.
--   platform_costs       one row per thing paid for: its name, one-off or recurring, and for recurring the period in months (1 monthly, 24 biennial).
--   platform_cost_rates  what it cost, and from when. A rate that changes is a SECOND row: the old one is end-dated, so the early months still add
--                        up at the old figure. amount null = not known yet (TBA); it is never zero. No total is stored anywhere.
--   public_platform_costs  the public read.  product_admin_save_platform_cost / product_admin_delete_platform_cost  the only writes
--                        (product administrator + aal2, as 0441: a list of people, outside the card system; Lutan, 2026-12-08).
-- Not shelter-scoped: the product has no shelter. Additive and re-runnable.
-- To undo, in a new file: drop the two functions, drop view public_platform_costs, drop table platform_cost_rates, drop table platform_costs.

create table if not exists public.platform_costs (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (btrim(name) <> '' and length(name) <= 200),
  kind          text not null check (kind in ('one_off', 'recurring')),
  period_months integer check (period_months between 1 and 120),
  currency      text not null default 'THB' check (currency ~ '^[A-Z]{3}$'),
  updated_at    timestamptz not null default now(),
  updated_by    uuid,
  check ((kind = 'recurring') = (period_months is not null))
);

create table if not exists public.platform_cost_rates (
  id          uuid primary key default gen_random_uuid(),
  cost_id     uuid not null references public.platform_costs (id) on delete cascade,
  amount      numeric(12, 2) check (amount >= 0),
  starts_on   date,
  ends_on     date,
  approximate boolean not null default false,
  check (ends_on is null or (starts_on is not null and ends_on >= starts_on))
);
create index if not exists platform_cost_rates_cost_idx on public.platform_cost_rates (cost_id);

alter table public.platform_costs enable row level security;
alter table public.platform_cost_rates enable row level security;
revoke all on public.platform_costs, public.platform_cost_rates from anon, authenticated;
grant select, insert, update, delete on public.platform_costs, public.platform_cost_rates to service_role;

-- One row per rate; a cost with no rate still appears (null rate columns).
create or replace view public.public_platform_costs as
select c.id as cost_id, c.name, c.kind, c.period_months, c.currency, r.id as rate_id, r.amount, r.starts_on, r.ends_on, r.approximate
from public.platform_costs c
left join public.platform_cost_rates r on r.cost_id = c.id;

-- Owned by rls_definer like every public view since 0375, with the one policy that lets a row out (as 0441).
alter view public.public_platform_costs owner to rls_definer;
grant select on public.platform_costs, public.platform_cost_rates to rls_definer;
drop policy if exists platform_costs_public_view on public.platform_costs;
create policy platform_costs_public_view on public.platform_costs for select to rls_definer using (true);
drop policy if exists platform_cost_rates_public_view on public.platform_cost_rates;
create policy platform_cost_rates_public_view on public.platform_cost_rates for select to rls_definer using (true);
revoke insert, update, delete, truncate, references, trigger on public.public_platform_costs from authenticated, anon;
grant select on public.public_platform_costs to anon, authenticated, service_role;

-- p_cost: {"id"?, "name", "kind", "period_months", "currency"?, "rates":[{"amount","starts_on","ends_on","approximate"}]}. The rates sent
-- REPLACE the stored ones, atomically. Two rates of one cost may not overlap, which would count the same months twice.
create or replace function public.product_admin_save_platform_cost(p_cost jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid; r jsonb; n integer;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if p_cost is null or jsonb_typeof(p_cost -> 'rates') is distinct from 'array' or jsonb_array_length(p_cost -> 'rates') = 0 then
    raise exception 'a cost needs at least one rate' using errcode = '22023';
  end if;
  n := jsonb_array_length(p_cost -> 'rates');
  if n > 1 and p_cost ->> 'kind' <> 'recurring' then raise exception 'a one-off cost has one amount' using errcode = '22023'; end if;

  v_id := coalesce(nullif(p_cost ->> 'id', '')::uuid, gen_random_uuid());
  insert into public.platform_costs (id, name, kind, period_months, currency, updated_at, updated_by)
  values (v_id, btrim(p_cost ->> 'name'), p_cost ->> 'kind', nullif(p_cost ->> 'period_months', '')::integer,
          coalesce(nullif(p_cost ->> 'currency', ''), 'THB'), now(), (select auth.uid()))
  on conflict (id) do update set
    name = excluded.name, kind = excluded.kind, period_months = excluded.period_months, currency = excluded.currency,
    updated_at = now(), updated_by = (select auth.uid());

  delete from public.platform_cost_rates where cost_id = v_id;
  for r in select * from jsonb_array_elements(p_cost -> 'rates') loop
    insert into public.platform_cost_rates (cost_id, amount, starts_on, ends_on, approximate)
    values (v_id, nullif(r ->> 'amount', '')::numeric, nullif(r ->> 'starts_on', '')::date, nullif(r ->> 'ends_on', '')::date,
            coalesce((r ->> 'approximate')::boolean, false));
  end loop;

  if n > 1 and (
    exists (select 1 from public.platform_cost_rates where cost_id = v_id and starts_on is null)
    or exists (
      select 1 from public.platform_cost_rates a join public.platform_cost_rates b
        on b.cost_id = a.cost_id and b.id <> a.id and b.starts_on >= a.starts_on
      where a.cost_id = v_id and (a.ends_on is null or a.ends_on >= b.starts_on))
  ) then
    raise exception 'rates must each have a start date and must not overlap' using errcode = '22023';
  end if;
  return v_id;
end;
$$;
revoke all on function public.product_admin_save_platform_cost(jsonb) from public, anon;
grant execute on function public.product_admin_save_platform_cost(jsonb) to authenticated, service_role;

create or replace function public.product_admin_delete_platform_cost(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  delete from public.platform_costs where id = p_id;
end;
$$;
revoke all on function public.product_admin_delete_platform_cost(uuid) from public, anon;
grant execute on function public.product_admin_delete_platform_cost(uuid) to authenticated, service_role;

-- His figures, given 2026-12-08 in THB, as DATA: corrected on the console, never in code. He gave relative dates, so each is marked
-- approximate (mid-month); dates he did not give are null. A cost already there is left alone, rates and all.
with seed (id, name, kind, period_months, amount, starts_on) as (
  values
    ('c0570000-0000-4000-8000-000000000001'::uuid, 'AI subscription', 'recurring', 1, 4000::numeric, date '2026-09-15'),
    ('c0570000-0000-4000-8000-000000000002'::uuid, 'Google Drive storage', 'recurring', 1, 115, date '2026-12-01'),
    ('c0570000-0000-4000-8000-000000000003'::uuid, 'Internet (a share of the home connection)', 'recurring', 1, 100, date '2026-10-15'),
    ('c0570000-0000-4000-8000-000000000004'::uuid, 'Domain hosting', 'recurring', 24, 500, null),
    ('c0570000-0000-4000-8000-000000000005'::uuid, 'Raspberry Pi 5', 'one_off', null, 5000, null),
    ('c0570000-0000-4000-8000-000000000006'::uuid, 'Hard drive (backups and on-site cache)', 'one_off', null, 1000, null),
    ('c0570000-0000-4000-8000-000000000007'::uuid, 'UPS (battery backup)', 'one_off', null, 5000, null),
    ('c0570000-0000-4000-8000-000000000008'::uuid, 'AI machine for self-hosting', 'one_off', null, null, null)
), added as (
  insert into public.platform_costs (id, name, kind, period_months)
  select id, name, kind, period_months from seed
  on conflict (id) do nothing
  returning id
)
insert into public.platform_cost_rates (cost_id, amount, starts_on, approximate)
select s.id, s.amount, s.starts_on, s.starts_on is not null from seed s join added a on a.id = s.id;

notify pgrst, 'reload schema';
