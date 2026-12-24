-- consumer: none
-- #uatch t1: clear the UAT refresh history. Deletes finished (done), failed and cancelled (stopped) runs, with their table-by-table
-- records (uat_refresh_tables cascades from the run), but ALWAYS keeps any queued or running run and the most recent run, so a clear
-- normally leaves one line. It removes the log only; it never touches UAT's data. Returns how many runs it deleted.
-- Same gate as 0538's cancel: is_product_admin() AND aal2. Re-runnable (create or replace).
-- To undo, in a new file: drop function public.product_admin_clear_uat_refresh_history().
create or replace function public.product_admin_clear_uat_refresh_history()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  delete from public.uat_refresh_runs r
   where r.state in ('done', 'failed', 'cancelled')
     and r.id <> (select n.id from public.uat_refresh_runs n order by n.created_at desc, n.id desc limit 1);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.product_admin_clear_uat_refresh_history() from public, anon;
grant execute on function public.product_admin_clear_uat_refresh_history() to authenticated, service_role;
