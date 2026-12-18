-- #bdisc t4 (0570): a Discount line carries a negative VAT share; nothing else may be negative. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0570_discount_vat_harness.sql   (passes by raising 'HARNESS OK bdisc t4')
-- It proves what a signed-in login meets. It says nothing about anon.
begin;
do $$
declare
  u uuid; a uuid; rid uuid; sup uuid; k_vet uuid; k_disc uuid; bill uuid; v numeric; failed boolean; msg text;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-disc-a', 'ZZ disc A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select id into k_vet from bill_kinds where shelter_id = a and key = 'food';
  select id into k_disc from bill_kinds where shelter_id = a and key = 'discount';
  insert into suppliers (name, shelter_id) values ('ZZ disc supplier', a) returning id into sup;
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_disc', 'ZZ disc', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  -- the discount carries its share: 1070 (VAT 70) less 535 (VAT -35) = 535, printed VAT 35
  bill := save_bill(json_build_object('supplier_id', sup, 'amount', 535, 'vat_amount', 35)::jsonb,
    json_build_array(json_build_object('kind_id', k_vet, 'amount', 1070, 'vat_applicable', true),
                     json_build_object('kind_id', k_disc, 'amount', -535, 'vat_applicable', true))::jsonb);
  select vat_amount into v from bill_lines where bill_id = bill and amount < 0;
  if v is distinct from -35.00 then raise exception 'discount share is %, wanted -35', v; end if;

  -- without the share the same bill no longer reconciles (the printed VAT is 35, the lines say 70)
  failed := false;
  begin
    perform save_bill(json_build_object('supplier_id', sup, 'amount', 535, 'vat_amount', 35)::jsonb,
      json_build_array(json_build_object('kind_id', k_vet, 'amount', 1070, 'vat_applicable', true),
                       json_build_object('kind_id', k_disc, 'amount', -535, 'vat_applicable', false))::jsonb);
  exception when others then failed := sqlerrm = 'bill.vat_not_reconciled'; msg := sqlerrm; end;
  if not failed then raise exception 'unshared discount did not fail reconciliation: %', msg; end if;

  -- a share larger than the discount is refused
  failed := false;
  begin
    perform save_bill(json_build_object('supplier_id', sup, 'amount', 535)::jsonb,
      json_build_array(json_build_object('kind_id', k_vet, 'amount', 1070, 'vat_applicable', true),
                       json_build_object('kind_id', k_disc, 'amount', -535, 'vat_amount', -600))::jsonb);
  exception when others then failed := sqlerrm = 'bill.vat_over_price'; msg := sqlerrm; end;
  if not failed then raise exception 'oversized discount share saved: %', msg; end if;

  -- an ordinary line with a negative VAT is still refused, and so is a positive share on a discount
  failed := false;
  begin
    perform save_bill(json_build_object('supplier_id', sup, 'amount', 107)::jsonb,
      json_build_array(json_build_object('kind_id', k_vet, 'amount', 107, 'vat_amount', -1))::jsonb);
  exception when others then failed := true; end;
  if not failed then raise exception 'an item line with negative VAT saved'; end if;
  failed := false;
  begin
    perform save_bill(json_build_object('supplier_id', sup, 'amount', 535)::jsonb,
      json_build_array(json_build_object('kind_id', k_vet, 'amount', 1070),
                       json_build_object('kind_id', k_disc, 'amount', -535, 'vat_amount', 5, 'vat_applicable', true))::jsonb);
  exception when others then failed := true; end;
  if not failed then raise exception 'a discount with positive VAT saved'; end if;

  raise exception 'HARNESS OK bdisc t4';
end $$;
rollback;
