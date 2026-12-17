-- consumer: src/lib/management/stock-usage.ts, src/app/management/medications/page.tsx, src/app/management/purchasing/page.tsx, src/app/management/stock-usage/page.tsx
--
-- #rxcap t8 (docs/decisions/2026-12-17-forecast-leaves-out-owner-supplied.md). The stock forecast leaves out a
-- prescription marked owner_supplied (0559; null = no): the shelter buys none of it. Both bodies are 0284's with one
-- predicate added, because stock_medication_forecast() is the security-definer copy the purchasing page calls and a
-- change to the arithmetic must be made in both. cashflow_forecast() calls medication_forecast() and so follows.
-- Signatures, security, search_path, owner and grants are unchanged (create or replace keeps them). Re-runnable.

create or replace function medication_forecast(p_from date, p_to date)
returns table (
  medication_id uuid,
  medication_name text,
  dose_unit text,
  prescription_count bigint,
  resident_count bigint,
  dose_count bigint,
  quantity numeric
)
language sql
stable
set search_path = public
as $$
  select
    m.id,
    m.name,
    m.dose_unit,
    count(p.id),
    count(distinct p.resident_id),
    coalesce(sum(d.doses), 0),
    coalesce(sum(d.qty), 0)
  from medication m
  join prescriptions p on p.medication_id = m.id
  join resident_current_state s on s.resident_id = p.resident_id
  cross join lateral (
    select prescription_doses_between(p, p_from, p_to) as doses,
           prescription_quantity_between(p, p_from, p_to) as qty
  ) d
  where p.archived_at is null  -- 0124: an archived prescription is a deleted one
    and coalesce(p.owner_supplied, false) = false  -- #rxcap t8: the owner brings it, so none of it leaves stock
    and p.start_date <= p_to
    and (p.end_date is null or p.end_date >= p_from)
    and s.current_status not in ('Deceased', 'Adopted')
  group by m.id, m.name, m.dose_unit;
$$;

-- 4. The security-definer copy (0143), same arithmetic -----------------------------------------------------
create or replace function stock_medication_forecast(p_from date, p_to date)
returns table (medication_id uuid, medication_name text, dose_unit text, prescription_count bigint,
               resident_count bigint, dose_count bigint, quantity numeric)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
begin
  if not has_permission('stock.purchasing') then
    raise exception 'Not authorized to read the purchasing forecast.' using errcode = 'insufficient_privilege';
  end if;
  return query
  select
    m.id,
    m.name,
    m.dose_unit,
    count(p.id),
    count(distinct p.resident_id),
    coalesce(sum(d.doses), 0),
    coalesce(sum(d.qty), 0)
  from medication m
  join prescriptions p on p.medication_id = m.id
  join private.resident_current_state s on s.resident_id = p.resident_id
  cross join lateral (
    select prescription_doses_between(p, p_from, p_to) as doses,
           prescription_quantity_between(p, p_from, p_to) as qty
  ) d
  where p.archived_at is null  -- 0124: an archived prescription is a deleted one
    and coalesce(p.owner_supplied, false) = false  -- #rxcap t8: the owner brings it, so none of it leaves stock
    and p.start_date <= p_to
    and (p.end_date is null or p.end_date >= p_from)
    and s.current_status not in ('Deceased', 'Adopted')
  group by m.id, m.name, m.dose_unit;
end;
$$;

notify pgrst, 'reload schema';
