-- consumer: src/app/management/cashflow/page.tsx
-- #9b0vq t4 (docs/decisions/2026-12-28-cashflow-utilities-from-bills.md). cashflow_forecast() timed out on production over
-- six months. Measured on dev: diet_forecast() joined the resident_current_state view inside a nested loop, so the whole view
-- was worked out again for every diet line (140 lines x 273 animals, 850 of its 880 ms). The view is now read ONCE, as the
-- animals to leave out. medication_forecast() had the same join and gets the same change. Bodies are 0254's and 0560's
-- otherwise, with the same signatures, security, grants and rows. The security-definer purchasing copies are not changed.
-- Re-runnable.

create or replace function diet_forecast(p_from date, p_to date)
returns table (
  diet_type_id uuid,
  diet_type_name text,
  unit text,
  diet_count bigint,
  resident_count bigint,
  quantity numeric,
  cost numeric
)
language sql
stable
set search_path = public
as $$
  with gone as materialized (
    select resident_id from resident_current_state where current_status in ('Deceased', 'Adopted', 'Fostered')
  )
  select
    dt.id,
    dt.name,
    dt.unit,
    count(rd.id),
    count(distinct rd.resident_id),
    coalesce(sum(q.days * q.per_day), 0),
    coalesce(sum(q.days * q.per_day), 0) * coalesce(lc.cost_per_base_unit, dt.cost_per_unit)
  from resident_diets rd
  join diets d on d.id = rd.diet_id
  join diet_ingredients di on di.diet_id = rd.diet_id
  join diet_types dt on dt.id = di.diet_type_id
  join residents r on r.id = rd.resident_id
  left join item_latest_delivery_cost lc on lc.item_kind = 'diet_type' and lc.diet_type_id = dt.id
  left join item_unit_conversions c
    on c.diet_type_id = dt.id and lower(btrim(c.unit)) = lower(btrim(di.serving_unit))
  cross join lateral (
    select
      (least(p_to, coalesce(rd.end_date, p_to)) - greatest(p_from, rd.start_date) + 1)::numeric as days,
      di.qty_per_serving
        * case coalesce(r.size, 'Medium'::resident_size)
            when 'Small' then d.servings_small
            when 'Large' then d.servings_large
            else d.servings_medium
          end
        * coalesce(rd.portion_factor, 1) * coalesce(c.base_units_per, 1) as per_day
  ) q
  where rd.start_date <= p_to
    and (rd.end_date is null or rd.end_date >= p_from)
    and rd.resident_id not in (select resident_id from gone)
  group by dt.id, dt.name, dt.unit, dt.cost_per_unit, lc.cost_per_base_unit;
$$;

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
  with gone as materialized (
    select resident_id from resident_current_state where current_status in ('Deceased', 'Adopted')
  )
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
  cross join lateral (
    select prescription_doses_between(p, p_from, p_to) as doses,
           prescription_quantity_between(p, p_from, p_to) as qty
  ) d
  where p.archived_at is null  -- 0124: an archived prescription is a deleted one
    and coalesce(p.owner_supplied, false) = false  -- #rxcap t8: the owner brings it, so none of it leaves stock
    and p.start_date <= p_to
    and (p.end_date is null or p.end_date >= p_from)
    and p.resident_id not in (select resident_id from gone)
  group by m.id, m.name, m.dose_unit;
$$;

notify pgrst, 'reload schema';
