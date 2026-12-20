-- consumer: src/lib/health/counts.ts, src/app/api/health/snapshot/route.ts, worker/index.mjs
-- #dhlth t2: the numbers behind a per-shelter health report. Spec: docs/decisions/2026-12-20-shelter-health-counts.md.
--   private.waiting_total(p_shelter)         THE definition of "total open reviews", in one place.
--   public.shelter_waiting_daily             one row per shelter per day: shelter, day, total. Nothing else.
--   public.record_waiting_totals()           the daily job's one write, service role only. One shelter failing never stops the others.
--   public.product_admin_waiting_counts()    platform console: one row per shelter per queue key. Counts and keys, never a row.
--   public.product_admin_waiting_history(n)  platform console: every shelter's daily totals, newest n days.
--   public.waiting_history(n)                a shelter's own door: its own daily totals, for an Admin only.
-- A function of its own, NOT a widening of product_admin_shelters(): that one has been restated a dozen times and a restatement silently undoes the later ones.
-- Counts only: no name, amount, resident or supplier. Re-runnable. Undo (new file): drop the five functions and the table.

create or replace function private.waiting_total(p_shelter uuid)
  returns integer language sql stable security definer set search_path = public
as $$
  -- Tasks, not records (docs/decisions/2026-12-20-review-hub-shape.md section 3): every queue key added once, except that a resident photo
  -- waiting for approval is also "no profile photo", and photos.residents owns it, so overlap.profile_photo_and_photo_waiting is taken off.
  -- overlap.bill_no_supplier_and_no_file is NOT taken off: two different jobs on one bill, and the hub shows both.
  select coalesce(sum(case when w.queue = 'overlap.profile_photo_and_photo_waiting' then -w.waiting
                           when w.queue like 'overlap.%' then 0 else w.waiting end), 0)::int
    from private.waiting_counts_for(p_shelter) w;
$$;
revoke all on function private.waiting_total(uuid) from public, anon, authenticated;

create table if not exists public.shelter_waiting_daily (
  shelter_id uuid not null references public.shelters(id) on delete cascade,
  day        date not null,
  total      integer not null check (total >= 0),
  primary key (shelter_id, day)
);
alter table public.shelter_waiting_daily enable row level security;
revoke all on public.shelter_waiting_daily from public, anon, authenticated;
grant select, insert, update on public.shelter_waiting_daily to service_role;
-- No policy: no login reads or writes the table directly; the doors below are the only way in.

-- The day's own total. A second run the same day REFRESHES that day's figure (the later reading is the truer one; a missed day is simply absent).
drop function if exists public.record_waiting_totals();
create or replace function public.record_waiting_totals()
  returns table (out_shelter uuid, out_total integer, out_error text)
  language plpgsql security definer set search_path = public
as $$
declare s record; t integer;
begin
  -- Gate: the job runs as the service role (is_trusted_caller()). No login holding cards or Admin may call it; is_admin() is asked only to refuse it.
  if not (select is_trusted_caller()) or (select is_admin()) or auth.uid() is not null then
    raise exception 'record_waiting_totals is for the timer only' using errcode = '42501';
  end if;
  for s in select x.id from shelters x order by x.created_at, x.id loop
    begin
      t := private.waiting_total(s.id);
      insert into shelter_waiting_daily as d (shelter_id, day, total)
        values (s.id, (now() at time zone shelter_time_zone())::date, t)
        on conflict on constraint shelter_waiting_daily_pkey do update set total = excluded.total;
      out_shelter := s.id; out_total := t; out_error := null; return next;
    exception when others then
      out_shelter := s.id; out_total := null; out_error := sqlerrm; return next;
    end;
  end loop;
end $$;
revoke all on function public.record_waiting_totals() from public, anon, authenticated;
grant execute on function public.record_waiting_totals() to service_role;

create or replace function public.product_admin_waiting_counts()
  returns table (shelter_id uuid, queue text, waiting integer)
  language sql stable security definer set search_path = public
as $$
  select s.id, w.queue, w.waiting
    from shelters s cross join lateral private.waiting_counts_for(s.id) w
   where coalesce((select is_product_admin()), false)
   order by s.created_at, s.id, w.queue;
$$;
revoke all on function public.product_admin_waiting_counts() from public, anon;
grant execute on function public.product_admin_waiting_counts() to authenticated, service_role;

create or replace function public.product_admin_waiting_history(p_days integer default 31)
  returns table (shelter_id uuid, day date, total integer)
  language sql stable security definer set search_path = public
as $$
  select d.shelter_id, d.day, d.total
    from shelter_waiting_daily d
   where coalesce((select is_product_admin()), false)
     and d.day > (now() at time zone shelter_time_zone())::date - greatest(least(coalesce(p_days, 31), 400), 1)
   order by d.shelter_id, d.day;
$$;
revoke all on function public.product_admin_waiting_history(integer) from public, anon;
grant execute on function public.product_admin_waiting_history(integer) to authenticated, service_role;

create or replace function public.waiting_history(p_days integer default 31)
  returns table (day date, total integer)
  language sql stable security definer set search_path = public
as $$
  select d.day, d.total
    from shelter_waiting_daily d
   where d.shelter_id = current_shelter_id()
     and coalesce((select is_admin()), false)
     and d.day > (now() at time zone shelter_time_zone())::date - greatest(least(coalesce(p_days, 31), 400), 1)
   order by d.day;
$$;
revoke all on function public.waiting_history(integer) from public, anon;
grant execute on function public.waiting_history(integer) to authenticated, service_role;

notify pgrst, 'reload schema';
