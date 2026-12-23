-- 0614: a Gas line needs no premises; Electricity (and the rest of Utilities) still does. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0614_gas_needs_no_premises_harness.sql   (passes by raising 'HARNESS OK gas-no-premises')
-- It proves what a signed-in login meets (an aal2 product admin builds a shelter, then a login holding bills.all saves). Says nothing about anon.
begin;
do $$
declare
  u uuid; a uuid; rid uuid; res uuid; k_gas uuid; k_elec uuid;
  b uuid; dep uuid; fin uuid; fin2 uuid; msg text; failed boolean; bal numeric;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-gas-a', 'ZZ gas A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);


  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_gas', 'ZZ gas', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  select id into k_gas from bill_kinds where shelter_id = a and key = 'utility_gas';
  select id into k_elec from bill_kinds where shelter_id = a and key = 'utility_electricity';
  if k_gas is null or k_elec is null then raise exception 'a new shelter lacks Gas or Electricity'; end if;

  -- 1. a Gas line with no premises saves
  b := save_bill('{"amount":500}', json_build_array(json_build_object('kind_id', k_gas, 'amount', 500))::jsonb);
  set constraints all immediate; set constraints all deferred;
  if (select count(*) from bill_lines where bill_id = b and premises_id is null) <> 1 then raise exception 'gas line not saved without premises'; end if;

  -- 2. an Electricity line with no premises is still refused
  failed := false;
  begin perform save_bill('{"amount":500}', json_build_array(json_build_object('kind_id', k_elec, 'amount', 500))::jsonb);
  exception when others then failed := sqlerrm = 'bill.utility_needs_property'; msg := sqlerrm; end;
  if not failed then raise exception 'electricity without premises not refused: %', msg; end if;

  raise exception 'HARNESS OK gas-no-premises';
end $$;
rollback;
