-- consumer: src/app/management/cashflow/page.tsx, src/app/management/diets/page.tsx, src/app/management/stock-usage/page.tsx
--
-- #9b0vq t4. cashflow_forecast() timed out on production over six months: it asks diet_forecast() once per month, and
-- diet_forecast() costs about 1.7 s there whatever the period. The period-independent part is item_latest_delivery_cost:
-- since 0558 it calls receipt_line_cost() once for EVERY delivery line ever recorded (a security definer function, so it
-- cannot be inlined, and each call asks has_permission() again). The view now takes all the line amounts in ONE call of
-- receipt_line_costs(), which asks the permission once. diet_forecast() also reads the view once instead of once per
-- diet line. Same rule as receipt_line_cost(), same columns, same rows.
-- Re-runnable.

create or replace function public.receipt_line_costs()
  returns table (receipt_id uuid, amount numeric)
  language sql stable security definer set search_path = public
as $$
  select distinct on (l.stock_receipt_id) l.stock_receipt_id, l.amount
    from bill_lines l join bills b on b.id = l.bill_id
   where l.stock_receipt_id is not null and b.voided_at is null
     and ((select is_trusted_caller()) or (l.shelter_id = (select current_shelter_id())
       and ((select has_permission('stock.delivery')) or (select has_permission('stock.purchasing')))))
   order by l.stock_receipt_id;
$$;

revoke all on function public.receipt_line_costs() from public, anon;
grant execute on function public.receipt_line_costs() to authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.receipt_line_costs() owner to rls_definer;
  end if;
end $$;

-- create or replace keeps 0558's grants; restated because check-migration-grants asks for them.
create or replace view public.item_latest_delivery_cost with (security_invoker = true) as
  select distinct on (item_kind, coalesce(medication_id, diet_type_id))
         item_kind, medication_id, diet_type_id, money / quantity as cost_per_base_unit, received_at
    from (select r.item_kind, r.medication_id, r.diet_type_id, r.quantity, r.received_at, r.created_at, c.amount as money
            from public.stock_receipts r
            join public.receipt_line_costs() c on c.receipt_id = r.id) x
   where money > 0 and quantity > 0 and item_kind <> 'described'
   order by item_kind, coalesce(medication_id, diet_type_id), received_at desc, created_at desc;
grant select, maintain on public.item_latest_delivery_cost to authenticated;
grant all on public.item_latest_delivery_cost to service_role;

-- 0655's body, with the prices read once (the view was otherwise re-run for every diet line).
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
  ),
  -- 0660: the delivery prices, worked out once, not once per diet line.
  latest as materialized (
    select diet_type_id, cost_per_base_unit from item_latest_delivery_cost where item_kind = 'diet_type'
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
  left join latest lc on lc.diet_type_id = dt.id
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

notify pgrst, 'reload schema';
