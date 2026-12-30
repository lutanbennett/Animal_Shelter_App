-- #dhlth t8 (0672, 0673): the status page's figures. Each count is compared with a direct query (the two health ones with the app's own views,
-- read as an Admin of that shelter), a login that is not a product administrator gets no rows, and anon cannot call it. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/shelter_figures.sql   (passes by raising 'HARNESS OK dhlth-figures ...')
begin;
do $$
declare u uuid; s record; ra uuid; n int; d int; failed boolean; today date; mf date; seen text := ''; v int; b int; t0 timestamptz;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  -- seeded, so the month counts are not proven on zeros: one donation, one closed Adopt and one closed Deceased placement this month
  insert into public.donations (shelter_id, received_on, donor_name, method)
    select x.id, (now() at time zone x.time_zone)::date, 'zz harness', 'cash' from public.shelters x where x.key = 'lanna';
  insert into public.placement_history (shelter_id, resident_id, placement_type, start_date, end_date)
    select r.shelter_id, r.id, k.kind::placement_type, now() - interval '2 seconds', now() - interval '1 second'
      from (values ('Adopt'), ('Deceased')) k(kind)
      cross join lateral (select r.id, r.shelter_id from public.residents r join public.shelters x on x.id = r.shelter_id where x.key = 'lanna' order by r.created_at limit 1) r;
  create temp table f (shelter_id uuid, figure text, week date, n int);
  grant all on f to authenticated;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2', 'role', 'authenticated')::text, true);
  insert into f select * from public.product_admin_shelter_figures();
  t0 := clock_timestamp();
  reset role;

  for s in select x.id, x.key, x.time_zone tz from public.shelters x loop
    today := (now() at time zone s.tz)::date; mf := date_trunc('month', today)::date;
    select count(*) into n from f where f.shelter_id = s.id;
    if n <> 23 then raise exception '% has % rows, expected 23', s.key, n; end if;
    select count(*) into d from public.residents r where r.shelter_id = s.id and r.intake_date >= mf and r.intake_date <= today;
    if (select f.n from f where f.shelter_id = s.id and f.figure = 'animals.arrivals') <> d then raise exception '% arrivals', s.key; end if;
    select count(distinct p.resident_id) into d from public.placement_history p join public.residents r on r.id = p.resident_id where r.shelter_id = s.id and p.placement_type = 'Adopt' and (p.start_date at time zone s.tz)::date between mf and today;
    if (select f.n from f where f.shelter_id = s.id and f.figure = 'animals.adoptions') <> d then raise exception '% adoptions', s.key; end if;
    select count(distinct p.resident_id) into d from public.placement_history p join public.residents r on r.id = p.resident_id where r.shelter_id = s.id and p.placement_type = 'Deceased' and (p.start_date at time zone s.tz)::date between mf and today;
    if (select f.n from f where f.shelter_id = s.id and f.figure = 'animals.deaths') <> d then raise exception '% deaths', s.key; end if;
    select count(*) into d from public.donations x where x.shelter_id = s.id and x.received_on between mf and today;
    if (select f.n from f where f.shelter_id = s.id and f.figure = 'account.donations') <> d then raise exception '% donations', s.key; end if;
    select count(*) into d from public.audit_log a where a.shelter_id = s.id and a.actor is not null and a.op = 'INSERT' and a.at < t0 and (a.at at time zone s.tz)::date >= date_trunc('week', today)::date - 49;
    select coalesce(sum(f.n), 0) into v from f where f.shelter_id = s.id and f.figure = 'activity.records';
    if v <> d then raise exception '% records added % vs %', s.key, v, d; end if;
    select count(distinct a.actor) into d from public.audit_log a where a.shelter_id = s.id and a.actor is not null and a.at < t0 and (a.at at time zone s.tz)::date >= date_trunc('week', today)::date;
    if (select f.n from f where f.shelter_id = s.id and f.figure = 'activity.people' and f.week = date_trunc('week', today)::date) <> d then raise exception '% people this week', s.key; end if;

    -- health: the app's own views, as an Admin of this shelter
    select id into ra from public.roles where shelter_id = s.id and is_admin limit 1;
    if ra is null then continue; end if;
    delete from public.user_roles where user_id = u;
    insert into public.user_roles (user_id, role_id, shelter_id) values (u, ra, s.id);
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2', 'role', 'authenticated')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', s.id)::text, true);
    select count(*) into v from public.vaccination_due where is_overdue;
    select count(*) into b from public.blood_test_next_due where is_overdue;
    select count(*) into d from public.resident_current_state c join public.residents r on r.id = c.resident_id where r.shelter_id = s.id and c.current_status not in ('Adopted', 'Deceased');
    reset role;
    if (select f.n from f where f.shelter_id = s.id and f.figure = 'animals.in_care') <> d then raise exception '% in care % vs view %', s.key, (select f.n from f where f.shelter_id = s.id and f.figure = 'animals.in_care'), d; end if;
    if (select f.n from f where f.shelter_id = s.id and f.figure = 'health.vaccinations') <> v then raise exception '% vaccinations % vs view %', s.key, (select f.n from f where f.shelter_id = s.id and f.figure = 'health.vaccinations'), v; end if;
    if (select f.n from f where f.shelter_id = s.id and f.figure = 'health.blood_tests') <> b then raise exception '% blood tests % vs view %', s.key, (select f.n from f where f.shelter_id = s.id and f.figure = 'health.blood_tests'), b; end if;
    seen := seen || format(' | %s: %s', s.key, (select string_agg(f.figure || '=' || f.n, ' ' order by f.figure) from (select figure, sum(f2.n) n from f f2 where f2.shelter_id = s.id group by figure) f));
  end loop;

  if (select count(*) from f join public.shelters x on x.id = f.shelter_id where x.key = 'lanna' and f.figure in ('animals.adoptions', 'animals.deaths', 'account.donations') and f.n >= 1) <> 3 then raise exception 'seeded month rows not counted'; end if;
  delete from public.product_admins where user_id = u;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2', 'role', 'authenticated')::text, true);
  select count(*) into n from public.product_admin_shelter_figures(); if n <> 0 then raise exception 'ordinary login read figures: %', n; end if;
  reset role;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false; begin perform * from public.product_admin_shelter_figures(); exception when others then failed := true; end;
  reset role;
  if not failed then raise exception 'anon called the figures'; end if;
  raise exception 'HARNESS OK dhlth-figures%', seen;
end $$;
rollback;
