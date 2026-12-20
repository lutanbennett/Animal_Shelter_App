-- #dhlth t2 (0588): daily waiting totals. Product admin sees all shelters, a shelter's Admin only their own, an ordinary login and anon nothing;
-- the total leaves the overlap rows out. Sets request.jwt.claims role=anon where anon is meant (CLAUDE.md). Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/shelter_health_counts.sql   (passes by raising 'HARNESS OK dhlth')
begin;
do $$
declare u uuid; a uuid; b uuid; ra uuid; rv uuid; n int; failed boolean; tot int; raw int; na int; nb int;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-dhlth-a', 'ZZ dhlth A');
  b := public.product_admin_create_shelter('zz-dhlth-b', 'ZZ dhlth B');
  reset role;

  -- different rows: A holds two staged uploads, B none
  insert into public.document_uploads (shelter_id, drive_file_id, file_name, mime_type, chosen_type) values (a, 'zz-1', 'z1', 'image/jpeg', 'general_bill'), (a, 'zz-2', 'z2', 'image/jpeg', 'general_bill');
  -- total = sum of non-overlap keys minus the profile-photo overlap, whatever the shelter holds
  select coalesce(sum(waiting) filter (where queue not like 'overlap.%'), 0) - coalesce(sum(waiting) filter (where queue = 'overlap.profile_photo_and_photo_waiting'), 0)
    into raw from private.waiting_counts_for(a);
  if private.waiting_total(a) <> raw then raise exception 'total is not the defined sum: % vs %', private.waiting_total(a), raw; end if;

  -- the writer: a login may not call it; the service role may, twice, one row per shelter per day
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  failed := false; begin perform * from public.record_waiting_totals(); exception when others then failed := true; end;
  reset role;
  if not failed then raise exception 'a login ran the daily writer'; end if;
  set local role service_role;
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform * from public.record_waiting_totals();
  perform * from public.record_waiting_totals();
  reset role;
  select count(*) into n from public.shelter_waiting_daily where shelter_id in (a, b);
  if n <> 2 then raise exception 'two runs left % rows for two shelters; writer said %', n, (select string_agg(out_error, '; ') from public.record_waiting_totals() where out_error is not null); end if;
  if (select total from public.shelter_waiting_daily where shelter_id = a) <> private.waiting_total(a) then raise exception 'stored total differs'; end if;

  -- a second day's row for the history, so a gap is visible as absent
  insert into public.shelter_waiting_daily values (a, (now() at time zone shelter_time_zone())::date - 3, 7);

  -- product administrator: both shelters
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  select count(distinct shelter_id) into n from public.product_admin_waiting_counts() where shelter_id in (a, b);
  if n <> 2 then raise exception 'product admin counts saw % shelters', n; end if;
  select count(distinct shelter_id) into n from public.product_admin_waiting_history(31) where shelter_id in (a, b);
  if n <> 2 then raise exception 'product admin history saw % shelters', n; end if;
  select count(*) into na from public.product_admin_waiting_history(31) where shelter_id = a;
  if na <> 2 then raise exception 'history of A should hold 2 days, has %', na; end if;
  reset role;

  -- a login that is not a product admin: nothing from the console doors
  delete from public.product_admins where user_id = u;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1')::text, true);
  select count(*) into n from public.product_admin_waiting_counts(); if n <> 0 then raise exception 'ordinary login read console counts: %', n; end if;
  select count(*) into n from public.product_admin_waiting_history(31); if n <> 0 then raise exception 'ordinary login read console history: %', n; end if;
  reset role;

  -- a shelter's Admin sees only their own; a non-Admin on the same shelter sees nothing
  select id into ra from public.roles where shelter_id = a and is_admin limit 1;
  if ra is null then insert into public.roles (shelter_id, key, name, kind, is_admin) values (a, 'zz_dhlth_adm', 'ZZ admin', 'custom', true) returning id into ra; end if;
  delete from public.user_roles where user_id = u;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, ra, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*) into n from public.waiting_history(31); if n <> 2 then raise exception 'Admin of A saw % own days', n; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  select count(*) into n from public.waiting_history(31); if n > 1 then raise exception 'Admin of A saw % days of B', n; end if;
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_dhlth_vol', 'ZZ vol', 'custom') returning id into rv;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rv, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*) into n from public.waiting_history(31); if n <> 0 then raise exception 'non-Admin read history: %', n; end if;
  failed := false; begin perform count(*) from public.shelter_waiting_daily; exception when others then failed := true; end;
  reset role;
  if not failed then raise exception 'a login read the table directly'; end if;

  -- anon
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false; begin perform * from public.waiting_history(31); exception when others then failed := true; end;
  if not failed then raise exception 'anon called waiting_history'; end if;
  failed := false; begin perform * from public.product_admin_waiting_counts(); exception when others then failed := true; end;
  reset role;
  if not failed then raise exception 'anon called the console counts'; end if;
  raise exception 'HARNESS OK dhlth';
end $$;
rollback;
