-- Rollback harness for 0685_supplier_favourite_and_delete.sql. Dev only, after it is applied. Nothing is kept; success is HARNESS-OK.
--   node scripts/run-harness.mjs supabase/harness/0685_supplier_favourite_and_delete_harness.sql
-- It sets request.jwt.claims (role authenticated) and the x-shelter-id header, so it does exercise the card and shelter checks for a
-- signed-in login. It proves nothing about anon.
begin;

create function pg_temp.try_as(u uuid, shelter uuid, stmt text) returns text language plpgsql as $f$
declare n int; r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', shelter)::text, true);
  set local role authenticated;
  begin
    execute stmt;
    get diagnostics n = row_count;
    r := n::text;
  exception when others then
    get stacked diagnostics r = message_text;
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.headers', '', true);
  return r;
end $f$;

do $h$
declare
  a uuid; b uuid;
  u_sup uuid := gen_random_uuid(); u_con uuid := gen_random_uuid();
  r_sup uuid; r_con uuid;
  v_plain uuid; v_billed uuid; v_vet uuid; v_deliv uuid; v_other uuid; v_loc uuid;
  r text;
begin
  insert into public.shelters (key, name) values ('h0685-a', 'Harness A') returning id into a;
  insert into public.shelters (key, name) values ('h0685-b', 'Harness B') returning id into b;
  insert into auth.users (id, email) values (u_sup, 'h685-sup@example.invalid'), (u_con, 'h685-con@example.invalid');
  insert into public.roles (key, name, kind, shelter_id) values ('h685_sup', 'h', 'custom', a) returning id into r_sup;
  insert into public.roles (key, name, kind, shelter_id) values ('h685_con', 'h', 'custom', a) returning id into r_con;
  insert into public.role_permissions (role_id, activity, level, shelter_id)
    select r_sup, g.activity, g.level, a from public.card_grants g where g.card = 'suppliers';
  insert into public.role_permissions (role_id, activity, level, shelter_id)
    select r_con, g.activity, g.level, a from public.card_grants g where g.card = 'contacts';
  insert into public.user_roles (user_id, role_id, shelter_id) values (u_sup, r_sup, a), (u_con, r_con, a);

  insert into public.suppliers (name, shelter_id) values ('H plain', a) returning id into v_plain;
  insert into public.suppliers (name, shelter_id) values ('H billed', a) returning id into v_billed;
  insert into public.suppliers (name, shelter_id, is_vet) values ('H vet', a, true) returning id into v_vet;
  insert into public.suppliers (name, shelter_id) values ('H delivered', a) returning id into v_deliv;
  insert into public.suppliers (name, shelter_id) values ('H other shelter', b) returning id into v_other;
  insert into public.supplier_kinds (supplier_id, shelter_id, kind_id)
    select v_plain, a, k.id from public.bill_kinds k where k.shelter_id = a limit 1;
  if not found then
    with k as (insert into public.bill_kinds (shelter_id, key, label, vat_rule, behaviour) select a, k.key, k.label, k.vat_rule, k.behaviour from public.bill_kinds k limit 1 returning id)
    insert into public.supplier_kinds (supplier_id, shelter_id, kind_id) select v_plain, a, k.id from k;
  end if;
  insert into public.supplier_locations (supplier_id, shelter_id, name) values (v_plain, a, 'H branch') returning id into v_loc;
  insert into public.supplier_payees (name, supplier_id, shelter_id) values ('H payee', v_plain, a);
  insert into public.bills (supplier_id, shelter_id, amount) values (v_billed, a, 100);
  insert into public.stock_deliveries (supplier_id, shelter_id) values (v_deliv, a);

  -- favourite: the Suppliers card can, on and off
  r := pg_temp.try_as(u_sup, a, format('update public.suppliers set is_favourite = true where id = %L', v_vet));
  if r <> '1' then raise exception 'FAIL 1: suppliers card could not set the favourite (%)', r; end if;
  -- the Contacts card edits the vet, but not its favourite, and cannot add one already marked
  r := pg_temp.try_as(u_con, a, format('update public.suppliers set notes = %L where id = %L', 'n', v_vet));
  if r <> '1' then raise exception 'FAIL 2: contacts card lost its vet edit (%)', r; end if;
  r := pg_temp.try_as(u_con, a, format('update public.suppliers set is_favourite = false where id = %L', v_vet));
  if r <> 'suppliers.favourite_not_allowed' then raise exception 'FAIL 3: contacts card changed the favourite (%)', r; end if;
  r := pg_temp.try_as(u_con, a, 'insert into public.suppliers (name, is_vet, is_favourite) values (''H new vet'', true, true)');
  if r <> 'suppliers.favourite_not_allowed' then raise exception 'FAIL 4: contacts card added a favourite (%)', r; end if;

  -- delete: contacts card touches nothing; a bill or a delivery blocks
  r := pg_temp.try_as(u_con, a, format('delete from public.suppliers where id = %L', v_vet));
  if r <> '0' then raise exception 'FAIL 5: contacts card deleted (%)', r; end if;
  r := pg_temp.try_as(u_sup, a, format('delete from public.suppliers where id = %L', v_billed));
  if r <> 'suppliers.delete_blocked' then raise exception 'FAIL 6: a billed supplier was not blocked (%)', r; end if;
  r := pg_temp.try_as(u_sup, a, format('delete from public.suppliers where id = %L', v_deliv));
  if r <> 'suppliers.delete_blocked' then raise exception 'FAIL 7: a delivered supplier was not blocked (%)', r; end if;
  r := pg_temp.try_as(u_sup, a, format('select 1 from public.supplier_delete_blockers(%L) where kind = ''bills'' and n = 1', v_billed));
  if r <> '1' then raise exception 'FAIL 8: blockers did not list the bill (%)', r; end if;
  r := pg_temp.try_as(u_con, a, format('select 1 from public.supplier_delete_blockers(%L)', v_billed));
  if r <> 'suppliers.delete_not_allowed' then raise exception 'FAIL 9: contacts card listed blockers (%)', r; end if;

  -- another shelter's supplier is untouched, and its records are not listed
  r := pg_temp.try_as(u_sup, a, format('delete from public.suppliers where id = %L', v_other));
  if r <> '0' then raise exception 'FAIL 10: deleted across shelters (%)', r; end if;
  if not exists (select 1 from public.suppliers where id = v_other) then raise exception 'FAIL 11: other shelter supplier gone'; end if;

  -- unused: deleted, and its own details go with it
  r := pg_temp.try_as(u_sup, a, format('delete from public.suppliers where id = %L', v_plain));
  if r <> '1' then raise exception 'FAIL 12: could not delete an unused supplier (%)', r; end if;
  if exists (select 1 from public.supplier_kinds where supplier_id = v_plain)
     or exists (select 1 from public.supplier_locations where supplier_id = v_plain)
     or exists (select 1 from public.supplier_payees where supplier_id = v_plain) then
    raise exception 'FAIL 13: its own details were left behind';
  end if;
  r := pg_temp.try_as(u_sup, a, format('delete from public.suppliers where id = %L', v_vet));
  if r <> '1' then raise exception 'FAIL 14: could not delete an unused vet (%)', r; end if;

  raise exception 'HARNESS-OK 0685 | favourite and delete follow the Suppliers card';
end
$h$;

rollback;
