-- Rollback harness for 0335 / 0336 / 0337 (suppliers). Dev only.
-- Scoping: restated 2026-12-23 (#wrtst t6): every anon and login step sets its own claims and the shelter header; only the setup writes run as a trusted caller.
--   node scripts/run-harness.mjs supabase/harness/0335_suppliers_harness.sql
-- Success is the HARNESS-OK message, raised on purpose so nothing commits.
begin;

create function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
end $f$;

-- runs one statement as a login, returns the row count it touched or -1 when it was refused
create function pg_temp.try_as(u uuid, stmt text) returns int language plpgsql as $f$
declare n int;
begin
  perform pg_temp.as_user(u);
  set local role authenticated;
  begin
    execute stmt;
    get diagnostics n = row_count;
  exception when others then
    n := -1;
  end;
  reset role;
  return n;
end $f$;

do $h$
declare
  v_admin uuid; v_none uuid; v_reader uuid; v_ro uuid; v_role uuid; u uuid;
  v_contact uuid; v_c2 uuid; v_s uuid; v_s2 uuid; v_fc uuid; v_fs uuid; v_d uuid;
  v_sh uuid; n int; n_before int; n_after int; v_pub int;
begin
  -- Restated 2026-12-23 (#wrtst t6): the logins are made here, not found among whatever the database holds (a database with no usable
  -- login, or with the cards reshuffled, failed it for no reason about suppliers). One shelter, scoped by the header as a request would be.
  select r.shelter_id into v_sh from roles r where r.is_admin order by r.created_at limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_sh)::text, true);
  v_admin := gen_random_uuid(); v_none := gen_random_uuid(); v_reader := gen_random_uuid();
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select x, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','harness-sup-'||x||'@example.invalid','{}'::jsonb,'{}'::jsonb,now(),now() from unnest(array[v_admin, v_none, v_reader]) x;
  insert into user_roles (user_id, role_id, shelter_id, is_main) select v_admin, r.id, v_sh, true from roles r where r.shelter_id = v_sh and r.is_admin;
  -- v_none holds a role with no cards at all; v_reader a disposable role holding ONLY stock.delivery
  insert into roles (key, name, kind, shelter_id) values ('harness_none', 'Harness no cards', 'custom', v_sh) returning id into v_role;
  insert into user_roles (user_id, role_id, shelter_id, is_main) values (v_none, v_role, v_sh, true);
  insert into roles (key, name, kind, shelter_id) values ('harness_ro', 'Harness read only', 'custom', v_sh) returning id into v_role;
  insert into role_permissions (role_id, activity, level, shelter_id) values (v_role, 'stock.delivery', 2, v_sh);
  insert into user_roles (user_id, role_id, shelter_id, is_main) values (v_reader, v_role, v_sh, true);
  v_ro := v_reader;

  -- A. RETIRED 2026-12-23 (#wrtst t6): the back-fill from Vendor contacts (suppliers.source_contact_id) no longer exists, so a supplier is made directly.
  insert into suppliers (name, shelter_id) values ('Harness Vendor', v_sh) returning id into v_s;

  -- B. the permission: an admin writes, a card holder reads, nobody without a cell reads or writes
  n := pg_temp.try_as(v_admin, 'insert into suppliers (name) values (''Harness admin supplier'')');
  if n <> 1 then raise exception 'FAIL B1 admin could not insert (%)', n; end if;
  n := pg_temp.try_as(v_reader, 'select 1 from suppliers where id = ''' || v_s || '''');
  if n < 1 then raise exception 'FAIL B2 a stock.delivery holder cannot read a supplier (%)', n; end if;
  n := pg_temp.try_as(v_none, 'select 1 from suppliers');
  if n <> 0 then raise exception 'FAIL B3 a login with no supplier cell read % rows', n; end if;
  n := pg_temp.try_as(v_none, 'insert into suppliers (name) values (''x'')');
  if n <> -1 then raise exception 'FAIL B4 a login with no cell inserted a supplier (%)', n; end if;
  n := pg_temp.try_as(v_ro, 'insert into suppliers (name) values (''x'')');
  if n <> -1 then raise exception 'FAIL B5 a read-only holder inserted a supplier (%)', n; end if;
  n := pg_temp.try_as(v_ro, 'update suppliers set name = ''renamed'' where id = ''' || v_s || '''');
  if n <> 0 then raise exception 'FAIL B6 a read-only holder updated % supplier rows', n; end if;
  n := pg_temp.try_as(v_ro, 'delete from suppliers where id = ''' || v_s || '''');
  if n <> 0 then raise exception 'FAIL B7 a read-only holder deleted % supplier rows', n; end if;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin
    perform 1 from suppliers;
    reset role;
    raise exception 'FAIL B8 anon read suppliers';
  exception when insufficient_privilege then
    reset role;
  end;

  -- C. a Shelter Friend from a contact still works, from a supplier now works, and the check holds
  insert into contacts (name, type, phone) values ('Harness Friend Contact', 'Partner', '111') returning id into v_fc;
  insert into suppliers (name, phone) values ('Harness Friend Supplier', '222') returning id into v_s2;
  select count(*) into v_pub from public_shelter_friends;
  insert into shelter_friends (contact_id, published, show_phone) values (v_fc, true, true);
  insert into shelter_friends (supplier_id, published, show_phone) values (v_s2, true, true) returning id into v_fs;
  begin
    insert into shelter_friends (contact_id, supplier_id) values (v_fc, v_s2);
    raise exception 'FAIL C1 both subjects accepted';
  exception when check_violation or unique_violation then null;
  end;
  begin
    insert into shelter_friends (published) values (false);
    raise exception 'FAIL C2 no subject accepted';
  exception when check_violation then null;
  end;
  begin
    insert into shelter_friends (supplier_id) values (v_s2);
    raise exception 'FAIL C3 a second Friend for one supplier';
  exception when unique_violation then null;
  end;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  if (select count(*) from public_shelter_friends) <> v_pub + 2 then
    raise exception 'FAIL C4 website sees % Friends not %', (select count(*) from public_shelter_friends), v_pub + 2;
  end if;
  if (select phone from public_shelter_friends where name = 'Harness Friend Supplier') is distinct from '222' then
    raise exception 'FAIL C5 supplier Friend phone missing';
  end if;
  if (select phone from public_shelter_friends where name = 'Harness Friend Contact') is distinct from '111' then
    raise exception 'FAIL C6 contact Friend phone changed';
  end if;
  reset role;
  perform set_config('request.jwt.claims', '', true); -- trusted caller for the setup write (a card-less login may not archive)
  update suppliers set archived_at = now() where id = v_s2;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  if exists (select 1 from public_shelter_friends where name = 'Harness Friend Supplier') then
    raise exception 'FAIL C7 an archived supplier is still on the website';
  end if;
  reset role;

  -- D. RETIRED 2026-12-23 (#wrtst t6): the contact-to-supplier re-key of stock_deliveries (supplier_contact_id) was removed with the column; deliveries now point at suppliers only.

  raise exception 'HARNESS-OK admin writes, stock.delivery holder reads only, no-cell login reads and writes nothing, anon refused | Friend from contact and from supplier, both/neither/duplicate refused, website sees both and drops an archived supplier';
end;
$h$;
rollback;
