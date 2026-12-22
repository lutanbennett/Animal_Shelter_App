-- consumer: src/lib/health/waiting-reads.ts, src/app/review/WaitingTrendTile.tsx, src/app/admin/status/WaitingTrend.tsx
-- #dhlth t6: a shelter's own waiting trend is read by whoever holds the hub.waiting card (What is waiting), not by Admin only.
-- Admin still reads it: has_permission() answers true for the Admin role by its is_admin flag. Counts only, this shelter only. Re-runnable.
-- Undo (new file): restate the function with is_admin() in place of has_permission('hub.waiting').
create or replace function public.waiting_history(p_days integer default 31)
  returns table (day date, total integer)
  language sql stable security definer set search_path = public
as $$
  select d.day, d.total
    from shelter_waiting_daily d
   where d.shelter_id = current_shelter_id()
     and coalesce((select has_permission('hub.waiting')), false)
     and d.day > (now() at time zone shelter_time_zone())::date - greatest(least(coalesce(p_days, 31), 400), 1)
   order by d.day;
$$;
revoke all on function public.waiting_history(integer) from public, anon;
grant execute on function public.waiting_history(integer) to authenticated, service_role;
notify pgrst, 'reload schema';
