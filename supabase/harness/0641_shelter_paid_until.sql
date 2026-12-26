-- Harness for 0641 (#pdunt t1). Run: node scripts/run-harness.mjs supabase/harness/0641_shelter_paid_until.sql
-- begin ... rollback; ends by raising its result. Sets request.jwt.claims (a real product administrator's sub, and a non-PA login's), so
-- the gate is really exercised; it proves nothing about anon scoping. Proves: PA at aal2 sets, changes and clears; PA at aal1 and a non-PA
-- are refused (42501); a non-PA reads zero rows from the reader and is denied the table (42501) with the table-level role switched.
begin;
do $$
declare v_pa uuid; v_user uuid; v_s uuid; v_out text := ''; v_code text; v_d date; v_n int;
begin
  select user_id into v_pa from public.product_admins limit 1;
  select u.id into v_user from auth.users u where not exists (select 1 from public.product_admins p where p.user_id = u.id) limit 1;
  if v_pa is null or v_user is null then raise exception 'HARNESS SETUP: need a product admin and a non-PA login'; end if;
  insert into public.shelters (key, name) values ('pdunt-harness', 'pdunt harness') returning id into v_s;

  perform set_config('request.jwt.claims', json_build_object('sub', v_pa, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform public.product_admin_set_shelter_paid_until(v_s, date '2027-03-01');
  select paid_until into v_d from public.product_admin_shelter_paid_until() where shelter_id = v_s;
  v_out := v_out || 'set ' || coalesce(v_d::text, 'NULL') || '; ';
  perform public.product_admin_set_shelter_paid_until(v_s, date '2027-06-30');
  select paid_until into v_d from public.product_admin_shelter_paid_until() where shelter_id = v_s;
  v_out := v_out || 'changed ' || coalesce(v_d::text, 'NULL') || '; ';

  perform set_config('request.jwt.claims', json_build_object('sub', v_pa, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin perform public.product_admin_set_shelter_paid_until(v_s, null); v_out := v_out || 'FAIL aal1 allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'PA aal1 ' || v_code || '; '; end;

  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin perform public.product_admin_set_shelter_paid_until(v_s, date '2030-01-01'); v_out := v_out || 'FAIL non-PA set allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'non-PA set ' || v_code || '; '; end;
  select count(*) into v_n from public.product_admin_shelter_paid_until();
  v_out := v_out || 'non-PA reader rows ' || v_n || '; ';
  set local role authenticated;
  begin perform 1 from public.shelter_paid_until limit 1; v_out := v_out || 'FAIL table readable; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'non-PA table ' || v_code || '; '; end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_pa, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform public.product_admin_set_shelter_paid_until(v_s, null);
  select count(*) into v_n from public.product_admin_shelter_paid_until() where shelter_id = v_s;
  v_out := v_out || 'cleared rows ' || v_n || '; ';
  raise exception 'HARNESS RESULT: %', v_out;
end $$;
rollback;
