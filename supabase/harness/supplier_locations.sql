-- #slocn schema half (0510): supplier_locations, bill_accounts.supplier_location_id. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/supplier_locations.sql   (passes by raising 'HARNESS OK slocn schema')
-- The scoping checks set request.jwt.claims with role=anon / authenticated and an x-shelter-id header, so is_trusted_caller() is false
-- and the per-shelter restrictive policies really apply.
begin;
do $$
declare u uuid; a uuid; b uuid; rid uuid; sa uuid; sb uuid; la uuid; lb uuid; acc uuid; n int; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-slocn-a', 'ZZ slocn A');
  b := public.product_admin_create_shelter('zz-slocn-b', 'ZZ slocn B');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.suppliers (shelter_id, name) values (a, 'ZZ Makro') returning id into sa;
  insert into public.suppliers (shelter_id, name) values (b, 'ZZ Makro B') returning id into sb;
  insert into public.supplier_locations (shelter_id, supplier_id, name, branch_code) values (b, sb, 'ZZ B branch', '00001') returning id into lb;

  -- a login holding suppliers.directory (edit) on A
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_slocn', 'ZZ slocn', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'suppliers.directory', 2, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  insert into public.supplier_locations (supplier_id, name, branch_code) values (sa, 'ZZ Chiang Mai', '00048') returning id into la;
  -- shelter stamped from the header default
  if (select shelter_id from public.supplier_locations where id = la) <> a then raise exception 'shelter not stamped'; end if;
  -- same branch code twice on one supplier is refused (case/space-insensitive); null codes may repeat
  failed := false;
  begin insert into public.supplier_locations (supplier_id, name, branch_code) values (sa, 'ZZ dup', ' 00048 '); exception when unique_violation then failed := true; end;
  if not failed then raise exception 'duplicate branch code accepted'; end if;
  insert into public.supplier_locations (supplier_id, name) values (sa, 'ZZ nocode 1');
  insert into public.supplier_locations (supplier_id, name) values (sa, 'ZZ nocode 2');
  -- sees its own shelter's locations, not B's
  select count(*) into n from public.supplier_locations where id = lb;
  if n <> 0 then raise exception 'A login read a B location'; end if;
  select count(*) into n from public.supplier_locations;
  if n <> 3 then raise exception 'A login should see 3 own locations, saw %', n; end if;
  -- a bill account can point at a branch, text kept
  reset role;
  insert into public.bill_accounts (shelter_id, supplier, supplier_location_id) values (a, 'Makro Chiang Mai 00048', la) returning id into acc;
  if (select supplier from public.bill_accounts where id = acc) is distinct from 'Makro Chiang Mai 00048' then raise exception 'text not kept'; end if;
  -- header for B: the A login reads nothing of A's
  set local role authenticated;
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  select count(*) into n from public.supplier_locations;
  if n <> 0 then raise exception 'B header still reads A locations: %', n; end if;
  -- anon reads nothing and writes nothing
  reset role;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin select count(*) into n from public.supplier_locations; if n <> 0 then raise exception 'anon read rows'; end if;
  exception when insufficient_privilege then failed := true; end;
  reset role;
  -- no card, no write
  delete from public.role_permissions where role_id = rid;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin insert into public.supplier_locations (supplier_id, name) values (sa, 'ZZ nope'); exception when others then failed := true; end;
  reset role;
  if not failed then raise exception 'a login with no card inserted a location'; end if;
  raise exception 'HARNESS OK slocn schema';
end $$;
rollback;
