-- Harness for 0538 (#uatrf t2). Run: node scripts/run-harness.mjs supabase/harness/0538_uat_refresh_runs.sql
-- begin ... rollback: nothing is kept. It ends by raising its result.
-- Every call is made AS `authenticated` (set local role) with request.jwt.claims set, so grants, row security and the functions' own gates
-- are all exercised as a signed-in login would meet them; the service-role recorders are called as `service_role`.
-- It proves: a login that is not a product administrator cannot start, cancel or read a run, and cannot read either table directly; a
-- product administrator below aal2 cannot start one; a product administrator at aal2 can, and a SECOND live run is refused (23505) both
-- from the console function and from the PC script's path; after the first run ends a new one may start; the recorders are refused to
-- `authenticated`. Not shelter-scoped tables, so there is no anon scoping to prove; anon holds no grant at all (checked at the end).
begin;
do $$
declare
  v_pa uuid; v_user uuid; v_run uuid; v_run2 uuid; v_n integer; v_code text; v_out text := '';
begin
  select user_id into v_pa from public.product_admins limit 1;
  select u.id into v_user from auth.users u where not exists (select 1 from public.product_admins p where p.user_id = u.id) limit 1;
  if v_pa is null or v_user is null then raise exception 'HARNESS SETUP: need a product admin and a login that is not one'; end if;
  -- A run left live on dev by anyone would make the 23505 case meaningless; clear it inside this transaction.
  delete from public.uat_refresh_runs;

  -- 1. Not a product administrator, even at aal2.
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin perform public.product_admin_start_uat_refresh(); v_out := v_out || 'FAIL non-PA start allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'non-PA start ' || v_code || '; '; end;
  begin perform * from public.product_admin_uat_refresh_runs(); v_out := v_out || 'FAIL non-PA read allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'non-PA read ' || v_code || '; '; end;
  begin perform * from public.product_admin_uat_refresh_tables(gen_random_uuid()); v_out := v_out || 'FAIL non-PA tables allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'non-PA tables ' || v_code || '; '; end;
  begin perform public.product_admin_cancel_uat_refresh(gen_random_uuid()); v_out := v_out || 'FAIL non-PA cancel allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'non-PA cancel ' || v_code || '; '; end;
  begin perform 1 from public.uat_refresh_runs; v_out := v_out || 'FAIL direct read of runs allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'direct runs ' || v_code || '; '; end;
  begin perform 1 from public.uat_refresh_tables; v_out := v_out || 'FAIL direct read of tables allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'direct tables ' || v_code || '; '; end;
  begin perform public.record_uat_refresh_run(null, 'running'); v_out := v_out || 'FAIL recorder allowed to authenticated; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'recorder ' || v_code || '; '; end;
  reset role;

  -- 2. Product administrator at aal1: may read, may not start.
  perform set_config('request.jwt.claims', json_build_object('sub', v_pa, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  begin perform public.product_admin_start_uat_refresh(); v_out := v_out || 'FAIL aal1 start allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'PA aal1 start ' || v_code || '; '; end;
  select count(*) into v_n from public.product_admin_uat_refresh_runs();
  v_out := v_out || 'PA aal1 read ok (' || v_n || ' runs); ';
  reset role;

  -- 3. Product administrator at aal2: starts one; a second is refused, from the console and from the script path.
  perform set_config('request.jwt.claims', json_build_object('sub', v_pa, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  v_run := public.product_admin_start_uat_refresh();
  begin perform public.product_admin_start_uat_refresh(); v_out := v_out || 'FAIL second console run allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'second console run ' || v_code || '; '; end;
  reset role;
  set local role service_role;
  begin perform public.record_uat_refresh_run(null, 'running'); v_out := v_out || 'FAIL second script run allowed; ';
  exception when others then get stacked diagnostics v_code = returned_sqlstate; v_out := v_out || 'second script run ' || v_code || '; '; end;
  -- The cron's path: run to running, two tables recorded, run to done.
  perform public.record_uat_refresh_run(v_run, 'running');
  perform public.record_uat_refresh_table(v_run, 'public.residents', 1, 'done', false, 40, 0);
  perform public.record_uat_refresh_table(v_run, 'public.contacts', 2, 'done', true, 12, 9);
  perform public.record_uat_refresh_run(v_run, 'done');
  reset role;

  -- 4. The PA reads the tally; then a new run may start, and a cancel ends it.
  set local role authenticated;
  select r.tables_done into v_n from public.product_admin_uat_refresh_runs() r where r.id = v_run;
  if v_n is distinct from 2 then v_out := v_out || 'FAIL tally ' || coalesce(v_n::text, 'null') || '; '; else v_out := v_out || 'tally 2 done; '; end if;
  select count(*) into v_n from public.product_admin_uat_refresh_tables(v_run) where scrub_expected and rows_scrubbed = 9;
  v_out := v_out || 'scrub row read ' || v_n || '; ';
  v_run2 := public.product_admin_start_uat_refresh();
  v_out := v_out || 'new run after done ok; ';
  if public.product_admin_cancel_uat_refresh(v_run2) then v_out := v_out || 'cancel ok; '; else v_out := v_out || 'FAIL cancel; '; end if;
  reset role;
  -- A cron tick still in flight does not overwrite the cancel.
  set local role service_role;
  perform public.record_uat_refresh_run(v_run2, 'running');
  reset role;
  if (select state from public.uat_refresh_runs where id = v_run2) <> 'cancelled' then v_out := v_out || 'FAIL cancel overwritten; ';
  else v_out := v_out || 'cancel survives a late tick; '; end if;

  -- 5. anon holds nothing on either table.
  if has_table_privilege('anon', 'public.uat_refresh_runs', 'select') or has_table_privilege('anon', 'public.uat_refresh_tables', 'select')
     or has_function_privilege('anon', 'public.product_admin_start_uat_refresh()', 'execute') then
    v_out := v_out || 'FAIL anon holds a grant; ';
  else v_out := v_out || 'anon holds nothing; '; end if;

  raise exception 'HARNESS RESULT: %', v_out;
end $$;
rollback;
