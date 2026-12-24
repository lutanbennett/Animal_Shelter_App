-- #regst t10 (0623): an untyped taxed line works out at the COUNTRY rate: 10/110 on AU, 7/107 on TH. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0623_save_bill_country_rate_harness.sql   (passes by raising 'HARNESS OK regst t10')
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
  a := public.product_admin_create_shelter('zz-cr-a', 'ZZ cr A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select id into k_vet from bill_kinds where shelter_id = a and key = 'food';
  select id into k_disc from bill_kinds where shelter_id = a and key = 'discount';
  insert into suppliers (name, shelter_id) values ('ZZ cr supplier', a) returning id into sup;
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_cr', 'ZZ cr', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  reset role;
  insert into countries (code, tax_name, tax_rate, currency_code, time_zone) values ('AU','GST',10,'AUD','Australia/Sydney'), ('TH','VAT',7,'THB','Asia/Bangkok') on conflict (code) do update set tax_rate = excluded.tax_rate;
  -- the shelter's own old column stays 0 on purpose: the country row must win
  update shelters set country_code = 'AU', tax_rate = 0 where id = a;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  bill := save_bill(json_build_object('supplier_id', sup, 'amount', 110)::jsonb,
    json_build_array(json_build_object('kind_id', k_vet, 'amount', 110, 'vat_applicable', true))::jsonb);
  select vat_amount into v from bill_lines where bill_id = bill;
  if v is distinct from 10.00 then raise exception 'AU line VAT is %, wanted 10.00', v; end if;
  reset role;
  update shelters set country_code = 'TH', tax_rate = 7 where id = a;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  bill := save_bill(json_build_object('supplier_id', sup, 'amount', 107)::jsonb,
    json_build_array(json_build_object('kind_id', k_vet, 'amount', 107, 'vat_applicable', true))::jsonb);
  select vat_amount into v from bill_lines where bill_id = bill;
  if v is distinct from 7.00 then raise exception 'TH line VAT is %, wanted 7.00', v; end if;
  raise exception 'HARNESS OK regst t10: AU 10/110, TH 7/107';
end $$;
rollback;
