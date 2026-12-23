-- #bdsln step 1 (0526): the total rule, the line rules, the card rules, the VAT preset and the report. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0526_one_bill_path_harness.sql   (passes by raising 'HARNESS OK bdsln')
-- It proves what a signed-in login meets. It says nothing about anon beyond the grants.
begin;
do $$
declare
  u uuid; a uuid; rid uuid; sup1 uuid; sup2 uuid; res uuid; prem uuid;
  k_food uuid; k_med uuid; k_vet uuid; k_water uuid; k_mat uuid; k_un uuid;
  bill uuid; n int; r record; msg text; failed boolean; before_total numeric; after_total numeric;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-bills-a', 'ZZ bills A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  select id into k_food from bill_kinds where shelter_id = a and key = 'food';
  select id into k_med from bill_kinds where shelter_id = a and key = 'medicine';
  select id into k_vet from bill_kinds where shelter_id = a and key = 'vet_appointment';
  select id into k_water from bill_kinds where shelter_id = a and key = 'utility_water';
  select id into k_mat from bill_kinds where shelter_id = a and key = 'materials';
  select id into k_un from bill_kinds where shelter_id = a and key = 'unallocated' and archived_at is not null;
  if k_un is null then raise exception 'a new shelter has no hidden unallocated kind'; end if;
  if (select string_agg(vat_rule, ',' order by key) from bill_kinds where shelter_id = a and key in ('food', 'medicine', 'vet_appointment')) <> 'exempt,medication,vat' then
    raise exception 'new shelter VAT presets wrong';
  end if;
  failed := false;
  begin insert into bill_kinds (key, label, sort, shelter_id) values ('zz_none', 'ZZ', 500, a);
  exception when not_null_violation then failed := true; end;
  if not failed then raise exception 'a kind was saved without a VAT setting'; end if;

  insert into suppliers (name, shelter_id) values ('ZZ one kind', a) returning id into sup1;
  insert into suppliers (name, shelter_id, is_vet) values ('ZZ vet', a, true) returning id into sup2; -- vet-ness is suppliers.is_vet since 0527+ (was: holds the vet_appointment kind)
  insert into supplier_kinds (supplier_id, kind_id, shelter_id) values (sup1, k_mat, a), (sup2, k_vet, a), (sup2, k_med, a);
  insert into residents (name, shelter_id) values ('ZZ resident', a) returning id into res;
  insert into premises (name, shelter_id) values ('ZZ property', a) returning id into prem;

  delete from public.user_roles where user_id = u; -- rolled back with everything else
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_bills', 'ZZ bills', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  -- no card: refused
  failed := false;
  begin perform save_bill('{"amount":10}', '[]'); exception when others then failed := sqlerrm = 'bill.save_not_allowed'; end;
  if not failed then raise exception 'save without bills.all was not refused'; end if;
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;

  -- over the total: refused
  failed := false;
  begin perform save_bill('{"amount":100}', json_build_array(json_build_object('kind_id', k_food, 'amount', 101))::jsonb);
  exception when others then failed := sqlerrm = 'bill.lines_over_total'; msg := sqlerrm; end;
  if not failed then raise exception 'lines over the total saved: %', msg; end if;

  -- under: one Unallocated line, typed by the supplier's only kind, naming no property or animal
  bill := save_bill(json_build_object('amount', 100, 'supplier_id', sup1)::jsonb,
                    json_build_array(json_build_object('kind_id', k_food, 'amount', 60), json_build_object('kind_id', k_food, 'description', 'not priced'),
                                     json_build_object('kind_id', k_food, 'amount', 0))::jsonb);
  set constraints all immediate; set constraints all deferred;
  select count(*) into n from bill_lines where bill_id = bill;
  if n <> 4 then raise exception 'expected 4 lines, got %', n; end if;
  select * into r from bill_lines where bill_id = bill and is_unallocated;
  if r.amount <> 40 or r.kind_id <> k_mat or r.description <> 'Unallocated' then raise exception 'remainder wrong: % %', r.amount, r.kind_id; end if;
  if (select vat_applicable from bill_lines where bill_id = bill and amount = 60) then raise exception 'food carried VAT'; end if;

  -- a supplier with two kinds: unallocated kind. Medication from a vet supplier has VAT, elsewhere not, and it can be changed
  bill := save_bill(json_build_object('amount', 100, 'supplier_id', sup2)::jsonb,
                    json_build_array(json_build_object('kind_id', k_med, 'amount', 30), json_build_object('kind_id', k_med, 'amount', 30, 'vat_applicable', false))::jsonb);
  set constraints all immediate; set constraints all deferred;
  if (select kind_id from bill_lines where bill_id = bill and is_unallocated) <> k_un then raise exception 'two kinds did not give unallocated'; end if;
  if (select count(*) from bill_lines where bill_id = bill and vat_applicable) <> 1 then raise exception 'vet supplier medication VAT preset or override wrong'; end if;
  bill := save_bill(json_build_object('amount', 30, 'supplier_id', sup1)::jsonb, json_build_array(json_build_object('kind_id', k_med, 'amount', 30))::jsonb);
  if (select vat_applicable from bill_lines where bill_id = bill) then raise exception 'non-vet medication carried VAT'; end if;
  set constraints all immediate; set constraints all deferred;

  -- no lines at all
  bill := save_bill('{"amount":0}', '[]');
  if (select count(*) from bill_lines where bill_id = bill) <> 1 then raise exception 'an empty bill got no line'; end if;
  set constraints all immediate; set constraints all deferred;

  -- utility needs a property, treatment needs an animal
  failed := false;
  begin perform save_bill('{"amount":10}', json_build_array(json_build_object('kind_id', k_water, 'amount', 10))::jsonb);
  exception when others then failed := sqlerrm = 'bill.utility_needs_property'; end;
  if not failed then raise exception 'utility line without property saved'; end if;
  perform save_bill('{"amount":10}', json_build_array(json_build_object('kind_id', k_water, 'amount', 10, 'premises_id', prem))::jsonb);
  failed := false;
  begin perform save_bill('{"amount":10}', json_build_array(json_build_object('kind_id', k_vet, 'amount', 10))::jsonb);
  exception when others then failed := sqlerrm = 'bill.treatment_needs_animal'; end;
  if not failed then raise exception 'treatment line without resident saved'; end if;
  perform save_bill('{"amount":10}', json_build_array(json_build_object('kind_id', k_vet, 'amount', 10, 'resident_id', res))::jsonb);
  set constraints all immediate; set constraints all deferred;

  -- a login cannot write lines directly, correct or void without the Correct bills activity
  failed := false;
  begin insert into bill_lines (bill_id, kind_id, amount) values (bill, k_food, 1); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'a direct line insert was allowed'; end if;
  update bills set voided_at = now(), void_reason = 'x' where id = bill;
  if (select voided_at from bills where id = bill) is not null then raise exception 'voided without bills.correct'; end if;
  failed := false;
  begin perform save_bill(json_build_object('id', bill, 'amount', 5, 'correction_reason', 'x')::jsonb, '[]');
  exception when others then failed := sqlerrm = 'bill.correct_not_allowed'; end;
  if not failed then raise exception 'corrected without bills.correct'; end if;

  -- the report: a standing bill counts its priced lines, a voided one does not
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.correct', 2, a), (rid, 'reports.expenses', 1, a);
  set local role authenticated;
  select coalesce(sum(amount), 0) into before_total from expense_report(current_date, current_date);
  if before_total <> 100 + 100 + 30 + 10 + 10 then raise exception 'report total wrong: %', before_total; end if;
  perform save_bill(json_build_object('id', bill, 'amount', 5, 'correction_reason', 'typo')::jsonb, '[]');
  set constraints all immediate; set constraints all deferred;
  update bills set voided_at = now(), void_reason = 'x' where id = bill;
  select coalesce(sum(amount), 0) into after_total from expense_report(current_date, current_date);
  if before_total - after_total <> 0 then
    -- the corrected bill was the empty one (0), now 5 and voided, so the total is unchanged
    raise exception 'voided bill still counted: % %', before_total, after_total;
  end if;
  reset role;

  -- VAT (0527): worked out at 7/107, typed figures stand, and the lines must reconcile with the printed figure
  set local role authenticated;
  bill := save_bill('{"amount":1070,"vat_amount":70}', json_build_array(json_build_object('kind_id', k_mat, 'amount', 1070, 'vat_applicable', true))::jsonb);
  select * into r from bill_lines where bill_id = bill;
  if r.vat_amount <> 70 or r.vat_is_typed then raise exception 'VAT not worked out: %', r.vat_amount; end if;
  -- tolerance: 1 baht passes, more is refused. 0.5% of a large VAT figure is the wider bound
  perform save_bill('{"amount":1070,"vat_amount":71}', json_build_array(json_build_object('kind_id', k_mat, 'amount', 1070, 'vat_applicable', true))::jsonb);
  failed := false;
  begin perform save_bill('{"amount":1070,"vat_amount":71.01}', json_build_array(json_build_object('kind_id', k_mat, 'amount', 1070, 'vat_applicable', true))::jsonb);
  exception when others then failed := sqlerrm = 'bill.vat_not_reconciled'; end;
  if not failed then raise exception 'VAT more than 1 baht out saved'; end if;
  perform save_bill('{"amount":107000,"vat_amount":7035}', json_build_array(json_build_object('kind_id', k_mat, 'amount', 107000, 'vat_applicable', true))::jsonb);
  failed := false;
  begin perform save_bill('{"amount":107000,"vat_amount":7036}', json_build_array(json_build_object('kind_id', k_mat, 'amount', 107000, 'vat_applicable', true))::jsonb);
  exception when others then failed := sqlerrm = 'bill.vat_not_reconciled'; end;
  if not failed then raise exception 'VAT more than half a percent out saved'; end if;
  -- a typed figure stands, a blank header is not reconciled, and a line with no VAT carries none
  bill := save_bill('{"amount":200}', json_build_array(json_build_object('kind_id', k_mat, 'amount', 100, 'vat_amount', 3),
                                                        json_build_object('kind_id', k_food, 'amount', 100))::jsonb);
  if (select sum(vat_amount) from bill_lines where bill_id = bill) <> 3 or (select count(*) from bill_lines where bill_id = bill and vat_is_typed and vat_applicable) <> 1 then
    raise exception 'typed VAT wrong';
  end if;
  failed := false;
  begin perform save_bill('{"amount":100}', json_build_array(json_build_object('kind_id', k_mat, 'amount', 100, 'vat_amount', 3, 'vat_applicable', false))::jsonb);
  exception when others then failed := sqlerrm = 'bill.vat_on_exempt_line'; end;
  if not failed then raise exception 'VAT on an exempt line saved'; end if;
  failed := false;
  begin perform save_bill('{"amount":100}', json_build_array(json_build_object('kind_id', k_mat, 'amount', 5, 'vat_amount', 6))::jsonb);
  exception when others then failed := sqlerrm = 'bill.vat_over_price'; end;
  if not failed then raise exception 'VAT over the price saved'; end if;
  -- the remainder line's VAT can be said
  bill := save_bill('{"amount":1070,"vat_amount":70}', json_build_array(json_build_object('kind_id', k_food, 'amount', 0),
                    json_build_object('is_unallocated', true, 'vat_applicable', true))::jsonb);
  if (select vat_amount from bill_lines where bill_id = bill and is_unallocated) <> 70 then raise exception 'remainder VAT wrong'; end if;
  set constraints all immediate; set constraints all deferred;
  reset role;

  -- a write around the function that breaks the total is refused at commit
  failed := false;
  begin
    update bills set amount = amount + 1 where shelter_id = a and voided_at is null and amount = 100 and supplier_id = sup1;
    set constraints all immediate;
  exception when others then failed := sqlerrm = 'bill.lines_not_total'; end;
  if not failed then raise exception 'a total out of step was accepted'; end if;

  raise exception 'HARNESS OK bdsln';
end $$;
rollback;
