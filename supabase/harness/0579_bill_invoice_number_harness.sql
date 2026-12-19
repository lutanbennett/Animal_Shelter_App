-- #invno t1 (0579): the invoice number is optional, trimmed, never unique, left alone by an edit that omits it, scoped by shelter. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0579_bill_invoice_number_harness.sql   (passes by raising 'HARNESS OK invno')
-- Sets request.jwt.claims role=anon for the anon read, so the shelter scoping is really exercised there.
begin;
do $$
declare
  u uuid; a uuid; b uuid; rid uuid; sup uuid; k_food uuid; b1 uuid; b2 uuid; b3 uuid; b4 uuid; n int; v text; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-invno-a', 'ZZ invno A');
  b := public.product_admin_create_shelter('zz-invno-b', 'ZZ invno B');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select id into k_food from bill_kinds where shelter_id = a and key = 'food';
  insert into suppliers (name, shelter_id) values ('ZZ invno supplier', a) returning id into sup;
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_invno', 'ZZ invno', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a), (rid, 'bills.correct', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  -- create with a number: trimmed, letters, dashes and leading zeros kept
  b1 := save_bill(json_build_object('amount', 100, 'supplier_id', sup, 'invoice_number', '  INV-00123/b  ')::jsonb, '[]');
  select invoice_number into v from bills where id = b1;
  if v is distinct from 'INV-00123/b' then raise exception 'create did not store the trimmed number: %', v; end if;

  -- create with none, and with blanks: null, and both save
  b2 := save_bill(json_build_object('amount', 50, 'supplier_id', sup)::jsonb, '[]');
  b3 := save_bill(json_build_object('amount', 60, 'supplier_id', sup, 'invoice_number', '   ')::jsonb, '[]');
  if exists (select 1 from bills where id in (b2, b3) and invoice_number is not null) then raise exception 'a bill with no number stored one'; end if;

  -- the same number again for the same supplier saves (never unique)
  b4 := save_bill(json_build_object('amount', 70, 'supplier_id', sup, 'invoice_number', 'INV-00123/b')::jsonb, '[]');
  select count(*) into n from bills where supplier_id = sup and invoice_number = 'INV-00123/b';
  if n <> 2 then raise exception 'repeat number: expected 2 bills, got %', n; end if;

  -- an edit that does not mention it leaves it alone (today's form cannot wipe a number)
  perform save_bill(json_build_object('id', b1, 'amount', 110, 'supplier_id', sup, 'correction_reason', 'fix')::jsonb, '[]');
  select invoice_number into v from bills where id = b1;
  if v is distinct from 'INV-00123/b' then raise exception 'an edit without the key wiped or changed the number: %', v; end if;
  if (select amount from bills where id = b1) <> 110 then raise exception 'the edit did not apply'; end if;
  -- an edit that sends a new number changes it; a blank clears it
  perform save_bill(json_build_object('id', b1, 'amount', 110, 'supplier_id', sup, 'invoice_number', 'X9', 'correction_reason', 'fix')::jsonb, '[]');
  if (select invoice_number from bills where id = b1) <> 'X9' then raise exception 'edit did not change the number'; end if;
  perform save_bill(json_build_object('id', b1, 'amount', 110, 'supplier_id', sup, 'invoice_number', '', 'correction_reason', 'fix')::jsonb, '[]');
  if (select invoice_number from bills where id = b1) is not null then raise exception 'blank did not clear the number'; end if;

  -- other fields still behave: an unmatched remainder still becomes an Unallocated line, over-total still refused
  if (select count(*) from bill_lines where bill_id = b2 and is_unallocated and amount = 50) <> 1 then raise exception 'unallocated remainder wrong'; end if;
  failed := false;
  begin perform save_bill(json_build_object('amount', 10, 'invoice_number', 'Z')::jsonb, json_build_array(json_build_object('kind_id', k_food, 'amount', 11))::jsonb);
  exception when others then failed := sqlerrm = 'bill.lines_over_total'; end;
  if not failed then raise exception 'over-total bill was not refused'; end if;

  -- a lookup by number within the shelter (the warning read): one ordinary query
  select count(*) into n from bills where supplier_id = sup and invoice_number = 'INV-00123/b';
  if n <> 1 then raise exception 'lookup by supplier and number wrong: %', n; end if;

  -- another shelter's header sees none of these; anon reads nothing
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from bills where invoice_number is not null;
  if n <> 0 then raise exception 'shelter B sees % numbers of shelter A', n; end if;
  reset role;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin select count(*) into n from bills; if n <> 0 then raise exception 'anon read % bills', n; end if;
  exception when insufficient_privilege then failed := true; end;
  reset role;
  raise exception 'HARNESS OK invno';
end $$;
rollback;
