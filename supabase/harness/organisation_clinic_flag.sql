-- #orgcl additive step (0563): suppliers.is_clinic, the unique key and supplier_clinic_details. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/organisation_clinic_flag.sql  (passes by raising 'HARNESS OK orgcl additive')
-- It DOES set request.jwt.claims (role=authenticated / anon) and an x-shelter-id header, so is_trusted_caller() is false
-- and the per-shelter restrictive policies really apply.
begin;
do $$
declare u uuid; a uuid; b uuid; rid uuid; sa uuid; sb uuid; n int; failed boolean; v_card text;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-orgcl-a', 'ZZ orgcl A');
  b := public.product_admin_create_shelter('zz-orgcl-b', 'ZZ orgcl B');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.suppliers (shelter_id, name, is_clinic) values (a, 'ZZ Org', true) returning id into sa;
  insert into public.suppliers (shelter_id, name, is_clinic) values (b, 'ZZ Org B', true) returning id into sb;
  insert into public.supplier_clinic_details (supplier_id, shelter_id, notes) values (sb, b, 'ZZ B notes');
  if (select is_clinic from public.suppliers where id = sa) is distinct from true then raise exception 'flag not kept'; end if;
  -- details cannot name another shelter's organisation
  failed := false;
  begin insert into public.supplier_clinic_details (supplier_id, shelter_id) values (sa, b);
  exception when foreign_key_violation then failed := true; end;
  if not failed then raise exception 'cross-shelter details accepted'; end if;

  -- each of the two cards' activities: write and read own shelter only
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_orgcl', 'ZZ orgcl', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  foreach v_card in array array['clinics.list', 'suppliers.directory'] loop
    delete from public.role_permissions where role_id = rid;
    insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, v_card, 2, a);
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
    insert into public.supplier_clinic_details (supplier_id, name_th, notes) values (sa, 'ZZ th', v_card);
    update public.supplier_clinic_details set notes = 'edited' where supplier_id = sa;
    select count(*) into n from public.supplier_clinic_details;
    if n <> 1 then raise exception '% should read 1 own row, saw %', v_card, n; end if;
    if (select shelter_id from public.supplier_clinic_details where supplier_id = sa) <> a then raise exception 'shelter not stamped'; end if;
    delete from public.supplier_clinic_details where supplier_id = sa;
    get diagnostics n = row_count;
    if n <> 1 then raise exception '% could not delete', v_card; end if;
    reset role;
  end loop;
  insert into public.supplier_clinic_details (supplier_id, shelter_id) values (sa, a);

  -- read level: reads, writes nothing
  delete from public.role_permissions where role_id = rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'clinics.list', 1, a);
  set local role authenticated;
  select count(*) into n from public.supplier_clinic_details;
  if n <> 1 then raise exception 'clinics.list read should read 1, saw %', n; end if;
  update public.supplier_clinic_details set notes = 'nope';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'read level updated'; end if;

  -- no card: reads nothing, writes nothing
  reset role;
  delete from public.role_permissions where role_id = rid;
  set local role authenticated;
  select count(*) into n from public.supplier_clinic_details;
  if n <> 0 then raise exception 'no-card login read %', n; end if;
  failed := false;
  begin insert into public.supplier_clinic_details (supplier_id) values (sb);
  exception when others then failed := true; end;
  if not failed then raise exception 'no-card login inserted'; end if;

  -- anon: nothing
  reset role;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin select count(*) into n from public.supplier_clinic_details; if n <> 0 then raise exception 'anon read rows'; end if;
  exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon was not refused'; end if;
  reset role;
  raise exception 'HARNESS OK orgcl additive';
end $$;
rollback;
