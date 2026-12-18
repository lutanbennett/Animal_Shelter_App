-- #bphfl t13 (0573). Dev only; rolls back. Run: node scripts/run-harness.mjs supabase/harness/0573_supplier_payees_harness.sql   (passes by raising 'HARNESS OK supplier_payees')
-- Proves: supplier-or-processor shape, one name over two suppliers allowed, duplicates refused, a name cannot be both, shelter scoping for ANON and authenticated,
-- and that a login holding no card reads and writes nothing.
begin;
do $$
declare a uuid; b uuid; sa uuid; sb uuid; sa2 uuid; u uuid; n int; ok boolean;
begin
  insert into shelters (key, name) values ('h573-a', 'H573 A') returning id into a;
  insert into shelters (key, name) values ('h573-b', 'H573 B') returning id into b;
  insert into suppliers (name, shelter_id) values ('H573 Makro', a) returning id into sa;
  insert into suppliers (name, shelter_id) values ('H573 Lotus', a) returning id into sa2;
  insert into suppliers (name, shelter_id) values ('H573 Other', b) returning id into sb;

  insert into supplier_payees (shelter_id, name, supplier_id) values (a, 'CP AXTRA PUBLIC CO., LTD.', sa);
  insert into supplier_payees (shelter_id, name, supplier_id, source) values (a, 'cp axtra public co., ltd.', sa2, 'learned');  -- one company, two shops: allowed
  insert into supplier_payees (shelter_id, name, is_processor) values (a, '2C2P', true);
  insert into supplier_payees (shelter_id, name, supplier_id) values (b, 'CP AXTRA PUBLIC CO., LTD.', sb);                         -- other shelter, same name: allowed

  ok := false; begin insert into supplier_payees (shelter_id, name, supplier_id) values (a, '  cp axtra public co., ltd. ', sa); exception when unique_violation then ok := true; end;
  if not ok then raise exception 'duplicate (name, supplier) accepted'; end if;
  ok := false; begin insert into supplier_payees (shelter_id, name, is_processor) values (a, ' 2c2p', true); exception when unique_violation then ok := true; end;
  if not ok then raise exception 'duplicate processor accepted'; end if;
  ok := false; begin insert into supplier_payees (shelter_id, name, supplier_id) values (a, '2c2p', sa); exception when check_violation then ok := true; end;
  if not ok then raise exception 'a processor name was also pointed at a supplier'; end if;
  ok := false; begin insert into supplier_payees (shelter_id, name, is_processor) values (a, 'H573 NoSupplier', false); exception when check_violation then ok := true; end;
  if not ok then raise exception 'a row with neither supplier nor processor accepted'; end if;
  ok := false; begin insert into supplier_payees (shelter_id, name, supplier_id, is_processor) values (a, 'H573 Both', sa, true); exception when check_violation then ok := true; end;
  if not ok then raise exception 'a row with both supplier and processor accepted'; end if;
  ok := false; begin insert into supplier_payees (shelter_id, name, supplier_id, source) values (a, 'H573 x', sa, 'guessed'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'unknown source accepted'; end if;

  -- anon: no grant at all
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  ok := false; begin perform count(*) from supplier_payees; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'anon can read supplier_payees'; end if;
  reset role;

  -- a signed-in login holding no card on shelter A: reads nothing, writes nothing
  select id into u from auth.users where email is not null order by created_at limit 1;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*) into n from supplier_payees where name ilike 'cp axtra%' or name = '2C2P';
  if n <> 0 then raise exception 'a login with no card reads % payee rows', n; end if;
  ok := false; begin insert into supplier_payees (shelter_id, name, supplier_id) values (a, 'H573 nocard', sa); exception when others then ok := true; end;
  if not ok then raise exception 'a login with no card inserted a payee'; end if;
  reset role;

  raise exception 'HARNESS OK supplier_payees';
end $$;
rollback;
