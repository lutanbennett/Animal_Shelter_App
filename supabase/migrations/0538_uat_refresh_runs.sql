-- consumer: none
--
-- #uatrf t2, THE SCHEMA HALF: the progress record of a "refresh UAT from production" run. docs/decisions/2026-12-14-uat-refresh-schema.md.
-- Nothing reads these objects until #uatrf t7 (the console button, the progress screen and the cron copy step) is built on them.
--
-- THE DESIGN, LUTAN 2026-12-14: a button in the PRODUCTION platform console starts a refresh; production holds a UAT write key and UAT never
-- holds production's. One Worker request cannot copy a database, so the press only INSERTS A RUN ROW; the 15-minute production cron copies the
-- next few tables per tick into UAT, in dependency order, until done. The data carried is option (c): public/private data, no auth, emails and
-- phone numbers scrubbed before the write, the run refuses if the scrub did not touch a table it expected to.
--
--   uat_refresh_runs    one row per run: who/what started it, when, its state, when it ended, why it failed.
--                       ONE LIVE RUN AT A TIME is the database's rule (uat_refresh_runs_one_live_idx), not the button's.
--   uat_refresh_tables  one row per table per run: its place in the order, state, rows copied, rows scrubbed, whether a scrub was expected,
--                       error, started/finished. The LIST of tables, their order and their scrub columns is NOT stored here: it is a
--                       constant beside t7's copy module, shared by the PC script (t9). The cron writes one row here as it reaches each table.
--
-- WHO MAY DO WHAT. Not shelter-scoped: a refresh is the product's, not a shelter's. RLS on, everything revoked from anon and authenticated.
--   product_admin_start_uat_refresh()       a product administrator WITH aal2 starts a run (0503's shape: PADMIN list, 0411).
--   product_admin_cancel_uat_refresh(id)    the same gate; ends a queued or running run, so a stuck run can never hold the button shut for good.
--   product_admin_uat_refresh_runs(n)       a product administrator reads the newest runs (reads stay at aal1, as 0411 left them).
--   product_admin_uat_refresh_tables(id)    a product administrator reads one run's per-table progress.
--   record_uat_refresh_run(...)             SERVICE ROLE ONLY, security invoker: the cron (t7) and the PC script (t9) move a run's state, and the
--                                           PC script starts its own run through it. The record_scheduled_writer_run (0408) shape.
--   record_uat_refresh_table(...)           SERVICE ROLE ONLY, security invoker: the cron/script records one table's progress.
-- Additive and re-runnable.
-- To undo, in a new file: drop the six functions, drop table uat_refresh_tables, drop table uat_refresh_runs.

create table if not exists public.uat_refresh_runs (
  id          uuid primary key default gen_random_uuid(),
  source      text not null default 'console' check (source in ('console', 'script')),
  started_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  state       text not null default 'queued' check (state in ('queued', 'running', 'done', 'failed', 'cancelled')),
  started_at  timestamptz,
  finished_at timestamptz,
  error       text check (error is null or length(error) <= 2000),
  check ((state in ('done', 'failed', 'cancelled')) = (finished_at is not null)),
  check (state <> 'failed' or error is not null)
);
-- One live run at a time. A second press while one is queued or running fails here with 23505, whatever the button showed.
create unique index if not exists uat_refresh_runs_one_live_idx on public.uat_refresh_runs ((true)) where state in ('queued', 'running');
create index if not exists uat_refresh_runs_created_idx on public.uat_refresh_runs (created_at desc);

create table if not exists public.uat_refresh_tables (
  run_id         uuid not null references public.uat_refresh_runs (id) on delete cascade,
  table_name     text not null check (table_name ~ '^(public|private)\.[a-z_][a-z0-9_]*$'),
  position       integer not null check (position >= 0),
  state          text not null default 'pending' check (state in ('pending', 'running', 'done', 'failed')),
  scrub_expected boolean not null default false,
  rows_copied    integer not null default 0 check (rows_copied >= 0),
  rows_scrubbed  integer not null default 0 check (rows_scrubbed >= 0),
  error          text check (error is null or length(error) <= 2000),
  started_at     timestamptz,
  finished_at    timestamptz,
  primary key (run_id, table_name),
  check (state <> 'failed' or error is not null)
);
create index if not exists uat_refresh_tables_order_idx on public.uat_refresh_tables (run_id, position);

alter table public.uat_refresh_runs enable row level security;
alter table public.uat_refresh_tables enable row level security;
revoke all on public.uat_refresh_runs, public.uat_refresh_tables from public, anon, authenticated;
grant select, insert, update, delete on public.uat_refresh_runs, public.uat_refresh_tables to service_role;

-- definer_all, the convention 0375 set for every RLS table (rls_definer is a NOLOGIN owner role, not a login). The product_admin_* functions
-- below are owned by rls_definer and reach the tables through it; no login holds a grant or a policy on either table.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.uat_refresh_runs, public.uat_refresh_tables to rls_definer;
    drop policy if exists definer_all on public.uat_refresh_runs;
    create policy definer_all on public.uat_refresh_runs for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.uat_refresh_tables;
    create policy definer_all on public.uat_refresh_tables for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- The press. Returns the new run's id. A run already queued or running refuses with 23505 (the unique index), worded for the screen.
create or replace function public.product_admin_start_uat_refresh()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  begin
    insert into public.uat_refresh_runs (source, started_by) values ('console', (select auth.uid())) returning id into v_id;
  exception when unique_violation then
    raise exception 'a UAT refresh is already queued or running' using errcode = '23505';
  end;
  return v_id;
end;
$$;
revoke all on function public.product_admin_start_uat_refresh() from public, anon;
grant execute on function public.product_admin_start_uat_refresh() to authenticated, service_role;

-- Ends a queued or running run as cancelled. Returns false if it was not live (already ended, or no such run). The cron reads the run's
-- state before each table, so a cancel stops it at the next table; tables already copied stay copied.
create or replace function public.product_admin_cancel_uat_refresh(p_run uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  update public.uat_refresh_runs set state = 'cancelled', finished_at = now()
   where id = p_run and state in ('queued', 'running');
  return found;
end;
$$;
revoke all on function public.product_admin_cancel_uat_refresh(uuid) from public, anon;
grant execute on function public.product_admin_cancel_uat_refresh(uuid) to authenticated, service_role;

-- The newest runs, newest first, with a per-run tally so the list needs no second call.
create or replace function public.product_admin_uat_refresh_runs(p_limit integer default 20)
returns table (id uuid, source text, started_by uuid, created_at timestamptz, state text, started_at timestamptz, finished_at timestamptz,
               error text, tables_total integer, tables_done integer, rows_copied bigint, rows_scrubbed bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  return query
    select r.id, r.source, r.started_by, r.created_at, r.state, r.started_at, r.finished_at, r.error,
           (select count(*)::integer from public.uat_refresh_tables t where t.run_id = r.id),
           (select count(*)::integer from public.uat_refresh_tables t where t.run_id = r.id and t.state = 'done'),
           (select coalesce(sum(t.rows_copied), 0)::bigint from public.uat_refresh_tables t where t.run_id = r.id),
           (select coalesce(sum(t.rows_scrubbed), 0)::bigint from public.uat_refresh_tables t where t.run_id = r.id)
      from public.uat_refresh_runs r
     order by r.created_at desc
     limit greatest(1, least(coalesce(p_limit, 20), 200));
end;
$$;
revoke all on function public.product_admin_uat_refresh_runs(integer) from public, anon;
grant execute on function public.product_admin_uat_refresh_runs(integer) to authenticated, service_role;

-- One run's tables, in copy order.
create or replace function public.product_admin_uat_refresh_tables(p_run uuid)
returns table (table_name text, "position" integer, state text, scrub_expected boolean, rows_copied integer, rows_scrubbed integer,
               error text, started_at timestamptz, finished_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  return query
    select t.table_name, t.position, t.state, t.scrub_expected, t.rows_copied, t.rows_scrubbed, t.error, t.started_at, t.finished_at
      from public.uat_refresh_tables t
     where t.run_id = p_run
     order by t.position, t.table_name;
end;
$$;
revoke all on function public.product_admin_uat_refresh_tables(uuid) from public, anon;
grant execute on function public.product_admin_uat_refresh_tables(uuid) to authenticated, service_role;

-- Owned by rls_definer, so they reach the tables through definer_all and nothing else (0375; rule 2 of tenancy-migration-lint.mjs).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_start_uat_refresh() owner to rls_definer;
    alter function public.product_admin_cancel_uat_refresh(uuid) owner to rls_definer;
    alter function public.product_admin_uat_refresh_runs(integer) owner to rls_definer;
    alter function public.product_admin_uat_refresh_tables(uuid) owner to rls_definer;
  end if;
end $$;

-- SERVICE ROLE ONLY, security INVOKER on purpose (0408's record_scheduled_writer_run): the Worker and the PC script call it with the service
-- key, which already holds the table grants, and nothing a signed-in login holds can reach it.
--   p_run null   starts a run from the PC script (source 'script', state 'running'); 23505 if one is live. Returns the new id.
--   p_run given  moves that run to p_state: 'running' stamps started_at once; 'done'/'failed'/'cancelled' stamp finished_at. A run that has
--                already ended is left alone (a cancel the console made is not overwritten by a cron tick still in flight). Returns p_run.
create or replace function public.record_uat_refresh_run(p_run uuid, p_state text, p_error text default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare v_id uuid;
begin
  if p_run is null then
    begin
      insert into public.uat_refresh_runs (source, state, started_at) values ('script', 'running', now()) returning id into v_id;
    exception when unique_violation then
      raise exception 'a UAT refresh is already queued or running' using errcode = '23505';
    end;
    return v_id;
  end if;
  update public.uat_refresh_runs
     set state = p_state,
         started_at = case when p_state = 'running' then coalesce(started_at, now()) else started_at end,
         finished_at = case when p_state in ('done', 'failed', 'cancelled') then now() else null end,
         error = case when p_state = 'failed' then coalesce(left(p_error, 2000), 'failed with no detail') else left(p_error, 2000) end
   where id = p_run and state in ('queued', 'running');
  return p_run;
end;
$$;
revoke all on function public.record_uat_refresh_run(uuid, text, text) from public, anon, authenticated;
grant execute on function public.record_uat_refresh_run(uuid, text, text) to service_role;

-- SERVICE ROLE ONLY, security invoker: one table's progress, upserted. Counts are the totals so far for that table, not increments.
create or replace function public.record_uat_refresh_table(
  p_run uuid, p_table text, p_position integer, p_state text, p_scrub_expected boolean,
  p_rows_copied integer default 0, p_rows_scrubbed integer default 0, p_error text default null)
returns void
language sql
set search_path = ''
as $$
  insert into public.uat_refresh_tables as t (run_id, table_name, position, state, scrub_expected, rows_copied, rows_scrubbed, error, started_at, finished_at)
  values (p_run, p_table, p_position, p_state, p_scrub_expected, coalesce(p_rows_copied, 0), coalesce(p_rows_scrubbed, 0), left(p_error, 2000),
          case when p_state <> 'pending' then now() end,
          case when p_state in ('done', 'failed') then now() end)
  on conflict (run_id, table_name) do update
    set position = excluded.position,
        state = excluded.state,
        scrub_expected = excluded.scrub_expected,
        rows_copied = excluded.rows_copied,
        rows_scrubbed = excluded.rows_scrubbed,
        error = excluded.error,
        started_at = coalesce(t.started_at, excluded.started_at),
        finished_at = excluded.finished_at
$$;
revoke all on function public.record_uat_refresh_table(uuid, text, integer, text, boolean, integer, integer, text) from public, anon, authenticated;
grant execute on function public.record_uat_refresh_table(uuid, text, integer, text, boolean, integer, integer, text) to service_role;

notify pgrst, 'reload schema';
