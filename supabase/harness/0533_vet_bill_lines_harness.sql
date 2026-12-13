-- #bdsln step 6 (0533): a visit's cost comes from bill lines, else the old typed figure, and counts exactly once. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0533_vet_bill_lines_harness.sql   (passes by raising 'HARNESS OK bdsln6')
begin;
do $$
declare
  u uuid; a uuid; rid uuid; res uuid; res2 uuid; vis uuid; bill uuid; vet uuid; v numeric; n int; failed boolean;
  b0 numeric; b1 numeric;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-vet-a', 'ZZ vet A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select id into vet from bill_kinds where shelter_id = a and key = 'vet_appointment';
  insert into residents (name, shelter_id) values ('ZZ one', a) returning id into res;
  insert into residents (name, shelter_id) values ('ZZ two', a) returning id into res2;
  -- an old visit with the figure typed on it
  insert into clinic_visits (resident_id, appointment_date, status, on_site, cost, shelter_id) values (res, now() - interval '3 days', 'completed', true, 500, a) returning id into vis;

  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_vet', 'ZZ vet', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values
    (rid, 'medical.visits', 2, a), (rid, 'reports.expenses', 1, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select coalesce(sum(amount), 0) into b0 from expense_report(current_date - 30, current_date);
  if b0 <> 500 then raise exception 'old cost counts %', b0; end if;

  -- a login can no longer type a figure, but may clear one and edit notes
  failed := false;
  begin update clinic_visits set cost = 600 where id = vis; exception when others then failed := sqlerrm = 'clinic_visit.cost_is_billed'; end;
  if not failed then raise exception 'a new cost was typed'; end if;
  update clinic_visits set notes = 'ZZ', cost = 500 where id = vis;
  select count(*) into n from bill_visit_picker();
  if n <> 0 then raise exception 'visit picker without bills.all'; end if;

  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  if (select count(*) from bill_visit_picker() where id = vis and resident_id = res) <> 1 then raise exception 'visit not offered'; end if;
  failed := false;
  begin perform save_bill('{"amount":800}', jsonb_build_array(jsonb_build_object('kind_id', vet, 'amount', 800, 'resident_id', res2, 'clinic_visit_id', vis)));
  exception when others then failed := sqlerrm = 'bill.visit_other_resident'; end;
  if not failed then raise exception 'another animal''s visit was accepted'; end if;
  bill := save_bill('{"amount":800}', jsonb_build_array(jsonb_build_object('kind_id', vet, 'amount', 800, 'resident_id', res, 'clinic_visit_id', vis)));
  set constraints all immediate; set constraints all deferred;
  select coalesce(sum(amount), 0) into b1 from expense_report(current_date - 30, current_date);
  if b1 <> 800 then raise exception 'billed visit counts %', b1; end if;

  -- medical.visits without bills: the cost is seen, the bill is not
  reset role;
  delete from public.role_permissions where role_id = rid and activity <> 'medical.visits';
  set local role authenticated;
  select cost into v from clinic_visit_costs(array[vis]);
  if v is distinct from 800 then raise exception 'visit cost %', v; end if;
  select count(*) into n from bills;
  if n <> 0 then raise exception 'a visits reader reads bills'; end if;

  -- no card: nothing
  reset role;
  delete from public.role_permissions where role_id = rid;
  set local role authenticated;
  if exists (select 1 from clinic_visit_costs(array[vis])) then raise exception 'cost without medical.visits'; end if;

  -- voided: the old figure comes back, once
  reset role;
  update bills set voided_at = now(), void_reason = 'harness' where id = bill;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.visits', 1, a), (rid, 'reports.expenses', 1, a);
  set local role authenticated;
  select cost into v from clinic_visit_costs(array[vis]);
  if v is distinct from 500 then raise exception 'after void %', v; end if;
  select coalesce(sum(amount), 0) into b1 from expense_report(current_date - 30, current_date);
  if b1 <> 500 then raise exception 'after void the report counts %', b1; end if;
  raise exception 'HARNESS OK bdsln6';
end $$;
rollback;
