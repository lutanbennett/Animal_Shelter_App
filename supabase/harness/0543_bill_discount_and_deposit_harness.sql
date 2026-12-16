-- #bdisc t1 + #bdpst t2/t3 (0543): Discount and Deposit kinds, negative money, the deposit link. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0543_bill_discount_and_deposit_harness.sql   (passes by raising 'HARNESS OK bdisc-bdpst')
-- It proves what a signed-in login meets (an aal2 product admin builds a shelter, then a login holding bills.all saves). Says nothing about anon.
begin;
do $$
declare
  u uuid; a uuid; rid uuid; res uuid; k_food uuid; k_disc uuid; k_dep uuid; k_vet uuid;
  b uuid; dep uuid; fin uuid; fin2 uuid; msg text; failed boolean; bal numeric;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-bdisc-a', 'ZZ bdisc A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  select id into k_food from bill_kinds where shelter_id = a and key = 'food';
  select id into k_disc from bill_kinds where shelter_id = a and key = 'discount';
  select id into k_dep from bill_kinds where shelter_id = a and key = 'deposit';
  select id into k_vet from bill_kinds where shelter_id = a and key = 'vet_appointment';
  if k_disc is null or k_dep is null then raise exception 'a new shelter lacks Discount or Deposit'; end if;
  if (select string_agg(vat_rule, ',') from bill_kinds where id in (k_disc, k_dep)) <> 'none,none' then raise exception 'VAT preset not none'; end if;
  insert into residents (name, shelter_id) values ('ZZ resident', a) returning id into res;

  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_bdisc', 'ZZ bdisc', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  -- 1. a negative Discount line saves: 1000 food, -100 discount, total 900
  b := save_bill('{"amount":900}', json_build_array(json_build_object('kind_id', k_food, 'amount', 1000), json_build_object('kind_id', k_disc, 'amount', -100))::jsonb);
  set constraints all immediate; set constraints all deferred;
  if (select amount from bills where id = b) <> 900 then raise exception 'discount bill total wrong'; end if;

  -- 2. a negative Food line is refused
  failed := false;
  begin perform save_bill('{"amount":900}', json_build_array(json_build_object('kind_id', k_food, 'amount', 1000), json_build_object('kind_id', k_food, 'amount', -100))::jsonb);
  exception when others then failed := sqlerrm = 'bill.negative_line_kind'; msg := sqlerrm; end;
  if not failed then raise exception 'negative food line not refused: %', msg; end if;

  -- 3. a negative total with no deposit link is refused at commit
  failed := false;
  begin perform save_bill('{"amount":-100}', json_build_array(json_build_object('kind_id', k_disc, 'amount', -100))::jsonb);
    set constraints all immediate;
  exception when others then failed := sqlerrm = 'bill.negative_needs_deposit'; msg := sqlerrm; end;
  set constraints all deferred;
  if not failed then raise exception 'unlinked negative bill not refused: %', msg; end if;

  -- 4. the deposit: 10000 as one Deposit line. The final bill: 6500 of procedures and a deposit applied line of -10000, total -3500
  dep := save_bill('{"amount":10000}', json_build_array(json_build_object('kind_id', k_dep, 'amount', 10000))::jsonb);
  fin := save_bill('{"amount":-3500}', json_build_array(json_build_object('kind_id', k_vet, 'amount', 6500, 'resident_id', res),
                    json_build_object('kind_id', k_dep, 'amount', -10000, 'deposit_bill_id', dep))::jsonb);
  set constraints all immediate; set constraints all deferred;
  if (select amount from bills where id = fin) <> -3500 then raise exception 'refund bill wrong'; end if;
  select sum(l.amount) into bal from bill_lines l where l.bill_id = dep or l.deposit_bill_id = dep;
  if bal <> 0 then raise exception 'deposit does not net to zero: %', bal; end if;

  -- 5. one deposit settled across two final bills (a long stay billed in parts)
  dep := save_bill('{"amount":9000}', json_build_array(json_build_object('kind_id', k_dep, 'amount', 9000))::jsonb);
  fin := save_bill('{"amount":1000}', json_build_array(json_build_object('kind_id', k_vet, 'amount', 5000, 'resident_id', res),
                    json_build_object('kind_id', k_dep, 'amount', -4000, 'deposit_bill_id', dep))::jsonb);
  fin2 := save_bill('{"amount":-1000}', json_build_array(json_build_object('kind_id', k_vet, 'amount', 4000, 'resident_id', res),
                    json_build_object('kind_id', k_dep, 'amount', -5000, 'deposit_bill_id', dep))::jsonb);
  set constraints all immediate; set constraints all deferred;
  select sum(l.amount) into bal from bill_lines l where l.bill_id = dep or l.deposit_bill_id = dep;
  if bal <> 0 then raise exception 'split deposit does not net to zero: %', bal; end if;

  -- 6. the link is refused on a non-Deposit line, to a bill that holds no deposit, and to the bill itself
  failed := false;
  begin perform save_bill('{"amount":10}', json_build_array(json_build_object('kind_id', k_food, 'amount', 10, 'deposit_bill_id', dep))::jsonb);
  exception when others then failed := sqlerrm = 'bill.deposit_link_kind'; msg := sqlerrm; end;
  if not failed then raise exception 'link on a food line not refused: %', msg; end if;
  failed := false;
  begin perform save_bill('{"amount":10}', json_build_array(json_build_object('kind_id', k_dep, 'amount', -10, 'deposit_bill_id', b))::jsonb);
  exception when others then failed := sqlerrm = 'bill.deposit_unknown'; msg := sqlerrm; end;
  if not failed then raise exception 'link to a non-deposit bill not refused: %', msg; end if;

  raise exception 'HARNESS OK bdisc-bdpst';
end $$;
rollback;
