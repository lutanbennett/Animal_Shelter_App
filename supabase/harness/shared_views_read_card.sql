-- #svwrd t1 (0675): who reads a shared saved view. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/shared_views_read_card.sql   (passes by raising 'HARNESS OK shared views read card')
-- Callers are REAL: role authenticated with request.jwt.claims set; never the trusted path.
begin;
do $$
declare mgr uuid; nocard uuid; reader uuid; sharer uuid; a uuid; b uuid; r_res uuid; r_share uuid; got text;
begin
  select id into mgr from auth.users where email is not null order by created_at, id limit 1;
  select id into nocard from auth.users where id <> mgr order by created_at, id limit 1;
  select id into reader from auth.users where id not in (mgr, nocard) order by created_at, id limit 1;
  select id into sharer from auth.users where id not in (mgr, nocard, reader) order by created_at, id limit 1;
  if sharer is null then raise exception 'the harness needs four auth users'; end if;
  insert into public.product_admins (user_id) values (mgr) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', mgr, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-sv-a', 'ZZ sv A');
  b := public.product_admin_create_shelter('zz-sv-b', 'ZZ sv B');
  reset role;
  delete from public.user_roles where user_id in (nocard, reader, sharer);
  delete from public.product_admins where user_id in (nocard, reader, sharer);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_sv_res', 'ZZ res', 'custom') returning id into r_res;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (r_res, 'resident.record', 1, a);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_sv_share', 'ZZ share', 'custom') returning id into r_share;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (r_share, 'reports.explorer_share', 2, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (reader, r_res, a), (sharer, r_share, a);
  insert into public.saved_dashboard_views (shelter_id, owner_id, scope, name, definition) values
    (a, mgr, 'shelter', 's-res', '{"subject":"residents"}'),
    (a, mgr, 'shelter', 's-exp', '{"subject":"expenses"}'),
    (a, mgr, 'shelter', 's-odd', '{}'),
    (a, nocard, 'personal', 'mine', '{"subject":"expenses"}'),
    (b, mgr, 'shelter', 's-b', '{"subject":"residents"}');

  set local role authenticated;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  -- no card: no shared view, but its own personal view
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', nocard, 'aal', 'aal1')::text, true);
  select coalesce(string_agg(name, ',' order by name), '') into got from public.saved_dashboard_views;
  if got <> 'mine' then raise exception 'no-card login (owner of mine) read: %', got; end if;

  -- the subject's card: that subject's shared views only, never another owner's personal one or another shelter's
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', reader, 'aal', 'aal1')::text, true);
  select coalesce(string_agg(name, ',' order by name), '') into got from public.saved_dashboard_views;
  if got <> 's-res' then raise exception 'resident.record login read: %', got; end if;

  -- the share card: every shared view of its shelter, and it can rename one whose subject it cannot read
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', sharer, 'aal', 'aal1')::text, true);
  select coalesce(string_agg(name, ',' order by name), '') into got from public.saved_dashboard_views;
  if got <> 's-exp,s-odd,s-res' then raise exception 'share-card login read: %', got; end if;
  update public.saved_dashboard_views set name = 's-exp2' where name = 's-exp';
  if not found then raise exception 'share card could not rename a shared view'; end if;
  reset role;
  raise exception 'HARNESS OK shared views read card';
end $$;
