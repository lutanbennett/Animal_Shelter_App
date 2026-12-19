-- NOTE (#wrtst t3): mentions shelter scoping but sets no request.jwt.claims with role=anon, so it proves nothing about anon (CLAUDE.md, Database migrations).
-- #bdsln step 7 (0534): one row per bill line with its supplier, month-only lines included, scoped by card. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0534_expense_lines_supplier_harness.sql   (passes by raising 'HARNESS OK bdsln7')
begin;
do $$
declare
  u uuid; a uuid; rid uuid; sup uuid; food uuid; med uuid; bill uuid; n int; v numeric; nm text; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-exp-a', 'ZZ exp A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select id into food from bill_kinds where shelter_id = a and key = 'food';
  select id into med from bill_kinds where shelter_id = a and key = 'medicine';
  insert into suppliers (name, shelter_id) values ('ZZ Shop', a) returning id into sup;

  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_exp', 'ZZ exp', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values
    (rid, 'bills.all', 2, a), (rid, 'reports.expenses', 1, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  bill := save_bill(json_build_object('amount', 300, 'supplier_id', sup)::jsonb,
    jsonb_build_array(jsonb_build_object('kind_id', food, 'amount', 100), jsonb_build_object('kind_id', med, 'amount', 200)));
  perform save_bill(json_build_object('amount', 50, 'date_precision', 'month', 'bill_period', date_trunc('month', current_date)::date, 'bill_date', null)::jsonb,
    jsonb_build_array(jsonb_build_object('kind_id', food, 'amount', 50)));

  select count(*), sum(amount), min(supplier_name) into n, v, nm from expense_report(current_date - 1, current_date + 1) where bill_id = bill and supplier_id = sup;
  if n <> 2 or v <> 300 or nm <> 'ZZ Shop' then raise exception 'lines % % %', n, v, nm; end if;
  select count(*), sum(total) into n, v from expense_month_only(date_trunc('year', current_date)::date, (date_trunc('year', current_date) + interval '1 year - 1 day')::date);
  if n <> 1 or v <> 50 then raise exception 'month only % %', n, v; end if;

  -- without the card neither is readable
  reset role;
  delete from public.role_permissions where role_id = rid and activity = 'reports.expenses';
  set local role authenticated;
  failed := false;
  begin perform * from expense_report(current_date, current_date); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'report read without the card'; end if;
  reset role;
  raise exception 'HARNESS OK bdsln7';
end $$;
rollback;
