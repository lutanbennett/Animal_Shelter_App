-- #uatch t1 (0621): the clear function keeps live runs and the newest run, deletes the rest with their table rows, refuses a non-admin. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/uat_refresh_clear.sql   (passes by raising 'HARNESS OK uatch clear')
begin;
do $$
declare u uuid; o uuid; q uuid; d1 uuid; f1 uuid; c1 uuid; n int; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  select id into o from auth.users where email is not null and id <> u order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  delete from public.product_admins where user_id = o;
  delete from public.uat_refresh_runs;
  insert into public.uat_refresh_runs (state, finished_at, created_at) values ('done', now(), now() - interval '5 hours') returning id into d1;
  insert into public.uat_refresh_runs (state, finished_at, error, created_at) values ('failed', now(), 'x', now() - interval '4 hours') returning id into f1;
  insert into public.uat_refresh_runs (state, finished_at, created_at) values ('cancelled', now(), now() - interval '3 hours') returning id into c1;
  insert into public.uat_refresh_runs (state, started_at, created_at) values ('running', now(), now() - interval '1 hour') returning id into q;
  insert into public.uat_refresh_tables (run_id, table_name, position) select id, 'public.zz', 1 from public.uat_refresh_runs;

  -- non-admin refused
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'aal', 'aal2')::text, true);
  failed := false;
  begin perform public.product_admin_clear_uat_refresh_history(); exception when others then failed := true; end;
  if not failed then raise exception 'non-admin was not refused'; end if;
  -- admin without aal2 refused
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1')::text, true);
  failed := false;
  begin perform public.product_admin_clear_uat_refresh_history(); exception when others then failed := true; end;
  if not failed then raise exception 'aal1 was not refused'; end if;
  -- admin with aal2: the running row is also the newest, so done/failed/cancelled (3) go
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  n := public.product_admin_clear_uat_refresh_history();
  if n <> 3 then raise exception 'expected 3 deleted, got %', n; end if;
  reset role;
  if (select count(*) from public.uat_refresh_runs) <> 1 or not exists (select 1 from public.uat_refresh_runs where id = q) then raise exception 'running row did not survive alone'; end if;
  if (select count(*) from public.uat_refresh_tables) <> 1 then raise exception 'table rows not cascaded'; end if;

  -- newest finished row survives when nothing is live
  update public.uat_refresh_runs set state = 'failed', finished_at = now(), error = 'x' where id = q;
  insert into public.uat_refresh_runs (state, finished_at, created_at) values ('done', now(), now() - interval '2 hours') returning id into d1;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  n := public.product_admin_clear_uat_refresh_history();
  if n <> 1 then raise exception 'expected 1 deleted, got %', n; end if;
  reset role;
  if not exists (select 1 from public.uat_refresh_runs where id = q) then raise exception 'newest row was deleted'; end if;
  raise exception 'HARNESS OK uatch clear';
end $$;
rollback;
