-- consumer: src/app/platform/uat-refresh/actions.ts
--
-- #uatrf t6: continue a failed UAT refresh. Lutan agreed it 2026-12-15. A failed run is finished, so Start would copy all 129 tables again.
-- product_admin_continue_uat_refresh() starts a NEW run and seeds its uat_refresh_tables rows as 'done' from the newest run, if that run
-- FAILED. The Worker's nextWork() (worker/uat-refresh.mjs) already skips tables recorded done, so the copy picks up at the first table
-- not done. A table that was mid-copy when the run failed is NOT carried over: it restarts from its first page, which deletes UAT's
-- copy of it and inserts again in one transaction (writeSql), so it is safe to repeat.
-- Same gate as product_admin_start_uat_refresh (0538): product administrator AND aal2. Outside the card system by design (platform console).
-- Refuses with 22023 when the newest run did not fail, 23505 when a run is live. Additive and re-runnable.
-- To undo, in a new file: drop function public.product_admin_continue_uat_refresh().

create or replace function public.product_admin_continue_uat_refresh()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_last uuid; v_state text; v_id uuid;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  select r.id, r.state into v_last, v_state from public.uat_refresh_runs r order by r.created_at desc limit 1;
  if v_last is null or v_state <> 'failed' then
    raise exception 'the latest UAT refresh did not fail, so there is nothing to continue' using errcode = '22023';
  end if;
  begin
    insert into public.uat_refresh_runs (source, started_by) values ('console', (select auth.uid())) returning id into v_id;
  exception when unique_violation then
    raise exception 'a UAT refresh is already queued or running' using errcode = '23505';
  end;
  insert into public.uat_refresh_tables (run_id, table_name, position, state, scrub_expected, rows_copied, rows_scrubbed, started_at, finished_at)
  select v_id, t.table_name, t.position, 'done', t.scrub_expected, t.rows_copied, t.rows_scrubbed, t.started_at, t.finished_at
    from public.uat_refresh_tables t where t.run_id = v_last and t.state = 'done';
  return v_id;
end;
$$;
revoke all on function public.product_admin_continue_uat_refresh() from public, anon;
grant execute on function public.product_admin_continue_uat_refresh() to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_continue_uat_refresh() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
