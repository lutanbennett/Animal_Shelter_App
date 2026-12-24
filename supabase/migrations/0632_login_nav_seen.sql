-- consumer: src/lib/menu/new-pages.ts, src/lib/menu/nav-seen-load.ts, src/app/hub/[hub]/actions.ts, src/app/hub/[hub]/page.tsx
-- #nvdsm t1: the pages whose New mark a login has dismissed, so a dismissal on the PC also holds on the phone. LAYOUT ONLY, never a permission.
--   Kept apart from login_nav_layout (0612) because that table's rows must name a hub and carry a one-original index; a dismissal has neither.
--   The nav_seen cookie stays as a fallback. A mark is hidden if either the row or the cookie says dismissed.
-- ACCESS: a row belongs to the login that owns it. Shelter scoping follows 0392 as 0612 does. Anon gets nothing. Capped at 200 rows per login.
-- Re-runnable. Undo, in a new file: drop table public.login_nav_seen; drop function public.login_nav_seen_cap();

create table if not exists public.login_nav_seen (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  route text not null check (left(route, 1) = '/' and length(route) <= 300),
  created_at timestamptz not null default now(),
  unique (user_id, route)
);
comment on table public.login_nav_seen is 'Pages whose New mark a login dismissed (0632). Layout only; grants nothing.';
create index if not exists login_nav_seen_shelter_idx on public.login_nav_seen (shelter_id);

create or replace function public.login_nav_seen_cap() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.login_nav_seen l where l.user_id = new.user_id) >= 200 then
    raise exception 'nav_seen_full' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists login_nav_seen_cap on public.login_nav_seen;
create trigger login_nav_seen_cap before insert on public.login_nav_seen
  for each row execute function public.login_nav_seen_cap();

alter table public.login_nav_seen enable row level security;

do $$
declare t text := 'login_nav_seen'; cmd text;
begin
  execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
  execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_select_own', t);
  execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
  execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_insert_own', t);
  execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
  execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_delete_own', t);
  execute format('revoke all on public.%I from anon', t);
  execute format('grant select, insert, delete on public.%I to authenticated', t);
  execute format('grant all on public.%I to service_role', t);
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.%I', 'shelter_scope_' || cmd, t);
    execute format('create policy %I on public.%I as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())', 'shelter_scope_' || cmd, t, cmd);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    execute format('drop policy if exists definer_all on public.%I', t);
    execute format('create policy definer_all on public.%I for all to rls_definer using (true) with check (true)', t);
  end if;
end $$;

grant select, insert, delete on public.login_nav_seen to authenticated;
grant all on public.login_nav_seen to service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.login_nav_seen;
    create policy definer_all on public.login_nav_seen for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
