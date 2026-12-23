-- consumer: src/lib/menu/nav-layout.ts, src/app/nav-layout/actions.ts, src/lib/menu/hub-pages.ts
-- #nvsix t7: a login's own arrangement of the navigation hubs. LAYOUT ONLY, never a permission.
--   login_nav_layout: one row per (login, page path, hub). is_replica=false is the page's ONE original placement for that login
--   (a "move": absent means the page sits in its default hub); is_replica=true is an extra box the login put the same page in.
--   A page is always shown by reference to the route registry, so a replica is the same page and cannot drift. A row for a page the
--   login's cards do not open is never drawn: cards are re-checked at render, so this table can deny nobody anything and grant nothing.
--   At most ONE original per (login, route) by a partial unique index. An original row only says where the page sits INSTEAD of its default
--   hub, so a page is always in exactly one original box whether or not it has a row (no row = default); the app never deletes an original
--   row except by Reset, which returns every page to its default. Capped at 200 rows per login by trigger.
-- ACCESS: a row belongs to the login that owns it. Shelter scoping follows 0392 as 0598 does. Anon gets nothing.
-- Re-runnable. Undo, in a new file: drop table public.login_nav_layout; drop function public.login_nav_layout_cap();

create table if not exists public.login_nav_layout (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  route text not null check (left(route, 1) = '/' and length(route) <= 300),
  hub text not null check (hub in ('residents','money','place','people','publicFace','shelter')),
  is_replica boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, route, hub)
);
comment on table public.login_nav_layout is 'A login''s own navigation layout (0612): where a page sits in the hubs. Layout only; the login''s cards still decide what is drawn.';
create unique index if not exists login_nav_layout_one_original on public.login_nav_layout (user_id, route) where not is_replica;
create index if not exists login_nav_layout_shelter_idx on public.login_nav_layout (shelter_id);

create or replace function public.login_nav_layout_cap() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.login_nav_layout l where l.user_id = new.user_id) >= 200 then
    raise exception 'nav_layout_full' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists login_nav_layout_guard on public.login_nav_layout;
drop function if exists public.login_nav_layout_guard();
drop trigger if exists login_nav_layout_cap on public.login_nav_layout;
create trigger login_nav_layout_cap before insert on public.login_nav_layout
  for each row execute function public.login_nav_layout_cap();

alter table public.login_nav_layout enable row level security;

do $$
declare t text := 'login_nav_layout'; cmd text;
begin
  execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
  execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_select_own', t);
  execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
  execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_insert_own', t);
  execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
  execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_update_own', t);
  execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
  execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_delete_own', t);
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
end $$;

grant select, insert, update, delete on public.login_nav_layout to authenticated;
grant all on public.login_nav_layout to service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.login_nav_layout;
    create policy definer_all on public.login_nav_layout for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
