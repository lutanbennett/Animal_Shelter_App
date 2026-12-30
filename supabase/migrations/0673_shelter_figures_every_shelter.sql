-- consumer: src/app/platform/status/page.tsx
-- #dhlth t8, fixing 0672 before it shipped: 0672 asked private.resident_current_state who is still in care, and that view is row-scoped to the
-- caller's shelter, so every other shelter counted 0 animals, vaccinations and blood tests. Same function, same figures, read from the tables.
-- Re-runnable. Undo (new file): drop the function.

create or replace function public.product_admin_shelter_figures()
  returns table (shelter_id uuid, figure text, week date, n integer)
  language sql stable security definer set search_path = public
as $$
  with sh as (
    select s.id, (now() at time zone s.time_zone)::date as today, s.time_zone as tz
      from shelters s
     where coalesce((select is_product_admin()), false)
  ),
  m as (select id, today, tz, date_trunc('month', today)::date as month_from, date_trunc('week', today)::date as week_from from sh),
  live as (
    -- Not through private.resident_current_state: that view runs under the per-shelter row rules, so it would answer for the caller's shelter only.
    -- The same rule, from the tables: Adopted or Deceased means the open placement is in that Lifecycle enclosure.
    select r.id as resident_id, r.shelter_id, r.blood_test_interval_months
      from residents r
     where r.shelter_id in (select id from sh)
       and not exists (
         select 1 from placement_history p
           join enclosures e on e.id = p.enclosure_id
           join zones z on z.id = e.zone_id
          where p.resident_id = r.id and p.end_date is null and z.name = 'Lifecycle' and e.name in ('Deceased', 'Adopted'))
  ),
  weeks as (select m.id, m.tz, g.w::date as week from m cross join lateral generate_series(m.week_from - 49, m.week_from, interval '7 days') g(w)),
  acts as (
    select a.shelter_id, date_trunc('week', a.at at time zone m.tz)::date as week, a.actor, a.op
      from audit_log a join m on m.id = a.shelter_id
     where a.actor is not null
       and a.at >= ((m.week_from - 49)::timestamp at time zone m.tz)
  )
  select m.id, 'animals.in_care', null::date, (select count(*)::int from live l where l.shelter_id = m.id) from m
  union all
  select m.id, 'animals.arrivals', null, (select count(*)::int from residents r where r.shelter_id = m.id and r.intake_date between m.month_from and m.today) from m
  union all
  select m.id, 'animals.' || k.figure, null,
         (select count(distinct p.resident_id)::int from placement_history p join residents r on r.id = p.resident_id
           where r.shelter_id = m.id and p.placement_type::text = k.kind and (p.start_date at time zone m.tz)::date between m.month_from and m.today)
    from m cross join (values ('adoptions', 'Adopt'), ('deaths', 'Deceased')) k(figure, kind)
  union all
  select m.id, 'health.vaccinations', null,
         (select count(*)::int
            from live l
            join immunization_types it on it.shelter_id = l.shelter_id
            left join lateral (select max(ir.date_administered) as last from immunization_records ir
                                where ir.resident_id = l.resident_id and ir.immunization_type_id = it.id and ir.archived_at is null) lr on true
           where l.shelter_id = m.id and (it.is_mandatory or lr.last is not null)
             and (lr.last is null or (it.interval_months is not null and (lr.last + (it.interval_months || ' months')::interval)::date < m.today)))
    from m
  union all
  select m.id, 'health.blood_tests', null,
         (select count(*)::int
            from live l
            left join lateral (select max(b.date) as last from blood_tests b where b.resident_id = l.resident_id) lt on true
           where l.shelter_id = m.id
             and (lt.last is null or (lt.last + (l.blood_test_interval_months || ' months')::interval)::date < m.today))
    from m
  union all
  select w.id, 'activity.people', w.week, (select count(distinct a.actor)::int from acts a where a.shelter_id = w.id and a.week = w.week) from weeks w
  union all
  select w.id, 'activity.records', w.week, (select count(*)::int from acts a where a.shelter_id = w.id and a.week = w.week and a.op = 'INSERT') from weeks w
  union all
  select m.id, 'account.donations', null, (select count(*)::int from donations d where d.shelter_id = m.id and d.received_on between m.month_from and m.today) from m;
$$;
revoke all on function public.product_admin_shelter_figures() from public, anon;
grant execute on function public.product_admin_shelter_figures() to authenticated, service_role;

notify pgrst, 'reload schema';
