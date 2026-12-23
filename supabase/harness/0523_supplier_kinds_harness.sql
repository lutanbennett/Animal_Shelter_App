-- Rollback harness for 0523_supplier_kinds.sql. Dev only, after it is applied. Success is the HARNESS-OK message.
--   node scripts/run-harness.mjs supabase/harness/0523_supplier_kinds_harness.sql
-- The shelter-scope reads run as `authenticated` with role=authenticated claims, so is_trusted_caller() is false.
-- That login is nobody (no cards), so the card policies are switched off by the harness adding a permissive
-- read-all policy: only the restrictive shelter scope is left deciding, which is the thing under test.
begin;
create policy h523_all on supplier_kinds for select to authenticated using (true);

do $h$
declare
  s_a uuid; s_b uuid; sup_a uuid; sup_b uuid; k_a uuid; k_a2 uuid; k_b uuid;
  n int;
begin
  insert into shelters (key, name) values ('h523-a', 'Harness A') returning id into s_a;
  insert into shelters (key, name) values ('h523-b', 'Harness B') returning id into s_b;
  insert into suppliers (name, shelter_id) values ('H523 Makro', s_a) returning id into sup_a;
  insert into suppliers (name, shelter_id) values ('H523 Makro', s_b) returning id into sup_b;
  -- A new shelter may already be seeded with kinds (0416), so these keys are the harness's own.
  insert into bill_kinds (key, label, vat_rule, shelter_id) values ('h523_food', 'H food', 'none', s_a) returning id into k_a;
  insert into bill_kinds (key, label, vat_rule, shelter_id) values ('h523_clean', 'H clean', 'none', s_a) returning id into k_a2;
  insert into bill_kinds (key, label, vat_rule, shelter_id) values ('h523_food', 'H food', 'none', s_b) returning id into k_b;

  -- 1. one supplier takes several kinds
  insert into supplier_kinds (shelter_id, supplier_id, kind_id) values (s_a, sup_a, k_a), (s_a, sup_a, k_a2), (s_b, sup_b, k_b);

  -- 2. the same pair twice is refused
  begin
    insert into supplier_kinds (shelter_id, supplier_id, kind_id) values (s_a, sup_a, k_a);
    raise exception 'the same supplier/kind pair was recorded twice';
  exception when unique_violation then null; end;

  -- 3. another shelter's kind, and another shelter's supplier, are refused
  begin
    insert into supplier_kinds (shelter_id, supplier_id, kind_id) values (s_a, sup_a, k_b);
    raise exception 'shelter A supplier took shelter B kind';
  exception when foreign_key_violation then null; end;
  begin
    insert into supplier_kinds (shelter_id, supplier_id, kind_id) values (s_b, sup_a, k_b);
    raise exception 'shelter B declared a kind on shelter A supplier';
  exception when foreign_key_violation then null; end;

  -- 4. shelter B's rows are invisible to a request for shelter A
  perform set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', s_a)::text, true);
  set local role authenticated;
  select count(*) into n from supplier_kinds where shelter_id in (s_a, s_b);
  if n <> 2 then raise exception 'shelter A should see its 2 rows only, saw %', n; end if;
  select count(*) into n from supplier_kinds where shelter_id = s_b;
  if n <> 0 then raise exception 'shelter A saw % of shelter B rows', n; end if;
  reset role;
  perform set_config('request.jwt.claims', '', true);

  -- 5. anon holds nothing
  if has_table_privilege('anon', 'public.supplier_kinds', 'select,insert,update,delete') then
    raise exception 'anon holds a privilege on supplier_kinds';
  end if;

  -- 6. a row dies with its kind, and with its supplier
  delete from bill_kinds where id = k_a2;
  select count(*) into n from supplier_kinds where supplier_id = sup_a;
  if n <> 1 then raise exception 'deleting a kind should leave 1 row, left %', n; end if;
  delete from suppliers where id = sup_a;
  select count(*) into n from supplier_kinds where supplier_id = sup_a;
  if n <> 0 then raise exception 'rows outlived their supplier: %', n; end if;

  raise exception 'HARNESS-OK: several kinds per supplier; same pair refused; cross-shelter supplier and kind refused; other shelter invisible; anon nothing; rows die with their kind and supplier';
end $h$;
rollback;
