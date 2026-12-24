-- #xprpt t1 (0618): the report explorer's functions and saved views. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer.sql   (passes by raising 'HARNESS OK report explorer')
-- Callers are REAL: role authenticated with request.jwt.claims set, and anon; never the trusted path (which stands every shelter policy aside).
begin;
do $$
declare u uuid; a uuid; b uuid; rid uuid; t jsonb; r jsonb; n int; failed boolean; sqlstate_ text; vid uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xp-a', 'ZZ xp A');
  b := public.product_admin_create_shelter('zz-xp-b', 'ZZ xp B');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.residents (shelter_id, name, species, sex, intake_date, resident_code) values
    (a, 'ZZ a1', 'dog', 'F', current_date - 3, 'ZZXPA1'), (a, 'ZZ a2', 'cat', 'M', current_date - 2, 'ZZXPA2'), (a, 'ZZ a3', 'dog', 'M', null, 'ZZXPA3'),
    (b, 'ZZ b1', 'dog', 'F', current_date - 3, 'ZZXPB1'), (b, 'ZZ b2', 'dog', 'F', current_date - 2, 'ZZXPB2'), (b, 'ZZ b3', 'dog', 'F', current_date - 1, 'ZZXPB3');
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xp_res', 'ZZ res', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  -- shelter A sees ITS arrivals only, and is told what the total leaves out
  t := public.explorer_totals('residents', 'arrivals', 'species', 'month', '[]', current_date - 30, current_date);
  if (t ->> 'total')::int <> 2 then raise exception 'A arrivals should be 2, got %', t ->> 'total'; end if;
  if (t -> 'left_out' -> 0 ->> 'count')::int <> 1 then raise exception 'left_out should name the 1 undated resident: %', t -> 'left_out'; end if;
  -- a filter narrows; drill rows are A's and none of B's
  t := public.explorer_totals('residents', 'arrivals', 'time', 'month', '[{"field":"species","op":"in","value":["dog"]}]', current_date - 30, current_date);
  if (t ->> 'total')::int <> 1 then raise exception 'filtered total should be 1, got %', t ->> 'total'; end if;
  r := public.explorer_rows('residents', 'arrivals', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or r::text like '%ZZ b%' then raise exception 'drill rows leak or miscount: %', r; end if;

  -- shelter B's header with A's login: A's role holds nothing on B, so the card refuses (and no B rows appear)
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  failed := false; begin perform public.explorer_totals('residents', 'arrivals', 'none', 'month', '[]', current_date - 30, current_date);
  exception when others then failed := true; end;
  if not failed then raise exception 'a login with no card on B read B totals'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  -- unknown names are refused with 22023 before any row is read
  foreach sqlstate_ in array array['subject','metric','dimension','grain','field','operator'] loop
    failed := false;
    begin
      if sqlstate_ = 'subject' then perform public.explorer_totals('users', 'arrivals');
      elsif sqlstate_ = 'metric' then perform public.explorer_totals('residents', 'name; drop table residents', 'none', 'month', '[]', current_date - 1, current_date);
      elsif sqlstate_ = 'dimension' then perform public.explorer_totals('residents', 'arrivals', 'microchip_number', 'month', '[]', current_date - 1, current_date);
      elsif sqlstate_ = 'grain' then perform public.explorer_totals('residents', 'arrivals', 'time', 'decade', '[]', current_date - 1, current_date);
      elsif sqlstate_ = 'field' then perform public.explorer_totals('residents', 'arrivals', 'none', 'month', '[{"field":"bio","op":"eq","value":"x"}]', current_date - 1, current_date);
      else perform public.explorer_totals('residents', 'arrivals', 'none', 'month', '[{"field":"species","op":"like","value":"%"}]', current_date - 1, current_date);
      end if;
    exception when sqlstate '22023' then failed := true; end;
    if not failed then raise exception 'unknown % was not refused with 22023', sqlstate_; end if;
  end loop;

  -- a subject whose card is not held gives nothing (42501), in totals and drill alike
  failed := false; begin perform public.explorer_totals('expenses', 'total', 'none', 'month', '[]', current_date - 30, current_date); exception when sqlstate '42501' then failed := true; end;
  if not failed then raise exception 'expenses read without reports.expenses'; end if;
  failed := false; begin perform public.explorer_rows('clinic_visits', 'visits', 'none', 'month', 'All', '[]', current_date - 30, current_date); exception when sqlstate '42501' then failed := true; end;
  if not failed then raise exception 'clinic visits read without medical.visits'; end if;

  -- saved views: personal per owner, A cannot see B's, shelter-scope writes refused to everyone
  insert into public.saved_dashboard_views (name, definition) values ('mine', '{"chartType":"bar"}') returning id into vid;
  failed := false; begin insert into public.saved_dashboard_views (scope, name, definition) values ('shelter', 'all', '{}'); exception when others then failed := true; end;
  if not failed then raise exception 'a shelter-wide view was written with no card to allow it'; end if;
  reset role;
  insert into public.saved_dashboard_views (shelter_id, owner_id, name, definition) values (b, u, 'b-view', '{}');
  insert into public.saved_dashboard_views (shelter_id, owner_id, scope, name, definition) values (b, u, 'shelter', 'b-shared', '{}');
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*) into n from public.saved_dashboard_views;
  if n <> 1 then raise exception 'A sees % views, expected only its own 1', n; end if;
  update public.saved_dashboard_views set name = 'zz' where shelter_id = b; get diagnostics n = row_count;
  if n <> 0 then raise exception 'A edited B views'; end if;
  reset role;

  -- anon is refused outright
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false; begin perform public.explorer_totals('residents', 'arrivals', 'none', 'month', '[]', current_date - 30, current_date); exception when others then failed := true; end;
  if not failed then raise exception 'anon read explorer totals'; end if;
  failed := false; begin perform count(*) from public.saved_dashboard_views; exception when others then failed := true; end;
  if not failed then raise exception 'anon read saved views'; end if;
  reset role;
  raise exception 'HARNESS OK report explorer';
end $$;
rollback;
