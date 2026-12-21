-- consumer: none (nothing reads these tables yet; #ainav t2 draws the pins and t3 the recent list on Admin's home page)
-- #ainav t1: two small tables keyed on the LOGIN (auth.users), not on a role and not on Admin.
--   login_pins:          one row per (login, CARD KEY). A card key, never a path, so a pin cannot rot when a page moves.
--   login_recent_visits: one row per (login, route path) with the last-visited time. A revisit refreshes the row, so a login
--                        holds each path once. CAPPED AT 20 PER LOGIN by a trigger that deletes the oldest beyond 20: the home
--                        page will show about five, 20 leaves room for "distinct, registry pages only" filtering in t3, and a
--                        bounded table cannot grow with use. login_pins is capped at 40 the same way (it refuses, not prunes:
--                        a favourite silently vanishing is worse than being told the list is full).
-- ACCESS: Lutan's answer of 2026-12-11 is Admin's home page only. A row is readable and writable by the login that owns it AND only
--   while that login is Admin (is_admin(), outside the card system by his ruling). Offering the feature to cards later is a policy
--   change in a new migration, not a rebuild: the tables do not know about Admin. Shelter scoping follows 0392: a restrictive
--   per-shelter policy and shelter_id defaulting to current_shelter_id(). Anon gets nothing.
-- Re-runnable. Undo, in a new file: drop table public.login_recent_visits; drop table public.login_pins;
--   drop function public.login_recent_visits_cap(); drop function public.login_pins_cap();

create table if not exists public.login_pins (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_key text not null check (length(btrim(card_key)) > 0),
  created_at timestamptz not null default now(),
  unique (user_id, card_key)
);
comment on table public.login_pins is 'A card a login has pinned as a favourite (0598). Stores the card KEY, never a path. Cap 40 per login (trigger refuses the 41st).';

create table if not exists public.login_recent_visits (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  route text not null check (left(route, 1) = '/' and length(route) <= 300),
  visited_at timestamptz not null default now(),
  unique (user_id, route)
);
comment on table public.login_recent_visits is 'The pages a login last visited (0598), one row per path, visited_at refreshed on a revisit. Capped at 20 per login: the oldest beyond that are deleted by trigger.';

create index if not exists login_pins_shelter_idx on public.login_pins (shelter_id);
create index if not exists login_recent_visits_user_idx on public.login_recent_visits (user_id, visited_at desc);
create index if not exists login_recent_visits_shelter_idx on public.login_recent_visits (shelter_id);

create or replace function public.login_pins_cap() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.login_pins p where p.user_id = new.user_id) >= 40 then
    raise exception 'login_pins_full' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists login_pins_cap on public.login_pins;
create trigger login_pins_cap before insert on public.login_pins
  for each row execute function public.login_pins_cap();

-- Runs as the owner so the prune is never blocked by the caller's own policies; it only touches the inserting login's rows.
create or replace function public.login_recent_visits_cap() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.login_recent_visits v
   where v.user_id = new.user_id
     and v.id not in (select r.id from public.login_recent_visits r where r.user_id = new.user_id order by r.visited_at desc, r.id limit 20);
  return null;
end $$;
revoke all on function public.login_recent_visits_cap() from public, anon, authenticated;
drop trigger if exists login_recent_visits_cap on public.login_recent_visits;
create trigger login_recent_visits_cap after insert or update on public.login_recent_visits
  for each row execute function public.login_recent_visits_cap();

alter table public.login_pins enable row level security;
alter table public.login_recent_visits enable row level security;

do $$
declare t text; cmd text;
begin
  foreach t in array array['login_pins','login_recent_visits'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()) and (select is_admin()))', t || '_select_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and (select is_admin()))', t || '_insert_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid()) and (select is_admin())) with check (user_id = (select auth.uid()) and (select is_admin()))', t || '_update_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()) and (select is_admin()))', t || '_delete_own', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    foreach cmd in array array['select','update','delete'] loop
      execute format('drop policy if exists %I on public.%I', 'shelter_scope_' || cmd, t);
      execute format('create policy %I on public.%I as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())', 'shelter_scope_' || cmd, t, cmd);
    end loop;
    if exists (select 1 from pg_roles where rolname = 'rls_definer') then
      execute format('drop policy if exists definer_all on public.%I', t);
      execute format('create policy definer_all on public.%I for all to rls_definer using (true) with check (true)', t);
    end if;
  end loop;
end $$;

-- Literal grants (the loop above does the same; these let check-migration-grants.mjs see them).
grant select, insert, update, delete on public.login_pins to authenticated;
grant all on public.login_pins to service_role;
grant select, insert, update, delete on public.login_recent_visits to authenticated;
grant all on public.login_recent_visits to service_role;

-- Literal definer_all policies (the loop above makes the same ones; written out so check-tenancy-migrations.mjs can see them).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.login_pins;
    create policy definer_all on public.login_pins for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.login_recent_visits;
    create policy definer_all on public.login_recent_visits for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
