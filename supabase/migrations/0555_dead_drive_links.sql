-- consumer: src/app/management/drive-links/page.tsx
--
-- #dlnkc t1. Where the nightly check of stored Drive ids keeps its result, and the one thing that may be cleared.
--   One row per shelter in drive_link_checks (latest run only) and its dead ids in drive_dead_links.
--   Two kinds: 'ledger' (drive_file_sizes, only the storage gauge) may be cleared; 'app_link' (anything the app opens)
--   may NOT, because clearing would hide that somebody removed a file in Drive.
--   Activity files.dead_links: Read sees the result, Edit clears ledger rows. Card drive_links (given to no role).
--   The job (#dlnkc t2) runs as service_role: drive_ids_stored() to read the ids, record_drive_link_check() to store.
-- Re-runnable. TO UNDO: drop the three functions, the two tables, the card_grants and card_features rows and the activity.

select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
insert into permission_activities (key, kind, area, sort)
values ('files.dead_links', 'level', 'management', 109)
on conflict (key) do update set kind = excluded.kind, area = excluded.area, sort = excluded.sort;
insert into card_grants (card, activity, level) values ('drive_links', 'files.dead_links', 2)
on conflict (card, activity) do update set level = excluded.level;
insert into card_features (card, feature_id)
select 'drive_links', cf.feature_id from card_features cf where cf.card = 'browse_files'
on conflict (card) do update set feature_id = excluded.feature_id;
select set_config('request.headers', '', true);

create table if not exists public.drive_link_checks (
  shelter_id uuid primary key default public.current_shelter_id() references public.shelters (id) on delete cascade,
  checked_at timestamptz not null default now(),
  ids_asked int not null check (ids_asked >= 0),
  ids_unasked int not null default 0 check (ids_unasked >= 0)
);
comment on table public.drive_link_checks is 'When a shelter''s stored Drive ids were last asked of Drive (0555, #dlnkc). Latest run only.';

-- The id column is NOT named *drive_file_id on purpose: the walk would find its own list and report it.
create table if not exists public.drive_dead_links (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.drive_link_checks (shelter_id) on delete cascade,
  table_name text not null,
  column_name text not null,
  row_id text,
  dead_drive_id text not null,
  kind text not null check (kind in ('ledger', 'app_link')),
  -- Drive's answer: '404' or 'trashed'.
  answer text not null
);
create index if not exists drive_dead_links_shelter_idx on public.drive_dead_links (shelter_id, kind);
comment on table public.drive_dead_links is 'The dead ids of the latest check (0555, #dlnkc). Replaced by each run.';

alter table public.drive_link_checks enable row level security;
revoke all on public.drive_link_checks from anon, authenticated, service_role;
grant select on public.drive_link_checks to authenticated;
grant select, insert, update, delete on public.drive_link_checks to service_role;
drop policy if exists drive_link_checks_read on public.drive_link_checks;
create policy drive_link_checks_read on public.drive_link_checks for select to authenticated
  using ((select public.has_permission('files.dead_links', 'read')));
drop policy if exists shelter_scope_select on public.drive_link_checks;
create policy shelter_scope_select on public.drive_link_checks as restrictive for select to authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());

alter table public.drive_dead_links enable row level security;
revoke all on public.drive_dead_links from anon, authenticated, service_role;
grant select on public.drive_dead_links to authenticated;
grant select, insert, update, delete on public.drive_dead_links to service_role;
drop policy if exists drive_dead_links_read on public.drive_dead_links;
create policy drive_dead_links_read on public.drive_dead_links for select to authenticated
  using ((select public.has_permission('files.dead_links', 'read')));
drop policy if exists shelter_scope_select on public.drive_dead_links;
create policy shelter_scope_select on public.drive_dead_links as restrictive for select to authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.drive_link_checks, public.drive_dead_links to rls_definer;
    drop policy if exists definer_all on public.drive_link_checks;
    create policy definer_all on public.drive_link_checks for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.drive_dead_links;
    create policy definer_all on public.drive_dead_links for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- Every Drive id one shelter stores, the walk scripts/check-drive-ids.mjs makes, in one request (the Worker has a
-- budget of 50 per run). platform_content is left out: those files are the platform's, not a shelter's. So is any
-- table with no shelter_id other than shelters itself. The pattern is DRIVE_ID_COLUMN in scripts/lib/drive-id-check.mjs.
create or replace function public.drive_ids_stored(p_shelter uuid)
  returns table (table_name text, column_name text, row_id text, drive_id text)
  language plpgsql stable security invoker set search_path = public
as $$
declare r record;
begin
  for r in
    select c.table_name as t, c.column_name as c,
           exists (select 1 from information_schema.columns s where s.table_schema = 'public' and s.table_name = c.table_name and s.column_name = 'id') as has_id
      from information_schema.columns c
      join information_schema.tables x using (table_schema, table_name)
     where c.table_schema = 'public' and x.table_type = 'BASE TABLE' and c.data_type = 'text'
       and c.column_name ~ '(drive_(file|folder|root_folder)_id|file_drive_id)$'
       and c.table_name <> 'platform_content'
       and (c.table_name = 'shelters' or exists (select 1 from information_schema.columns s
             where s.table_schema = 'public' and s.table_name = c.table_name and s.column_name = 'shelter_id'))
     order by 1, 2
  loop
    return query execute format(
      'select %L::text, %L::text, %s, x.%I from public.%I x where coalesce(x.%I, '''') <> '''' and x.%I = $1',
      r.t, r.c, case when r.has_id then 'x.id::text' else 'null::text' end, r.c, r.t, r.c,
      case when r.t = 'shelters' then 'id' else 'shelter_id' end)
      using p_shelter;
  end loop;
end $$;

-- Replace a shelter's result. p_dead: [{table, column, row_id, drive_id, answer}]. The kind is decided here, not sent.
create or replace function public.record_drive_link_check(p_shelter uuid, p_asked int, p_unasked int, p_dead jsonb)
  returns void
  language plpgsql security invoker set search_path = public
as $$
begin
  delete from drive_link_checks c where c.shelter_id = p_shelter;
  insert into drive_link_checks (shelter_id, ids_asked, ids_unasked) values (p_shelter, p_asked, p_unasked);
  insert into drive_dead_links (shelter_id, table_name, column_name, row_id, dead_drive_id, kind, answer)
  select p_shelter, d ->> 'table', d ->> 'column', d ->> 'row_id', d ->> 'drive_id',
         case when d ->> 'table' = 'drive_file_sizes' then 'ledger' else 'app_link' end, d ->> 'answer'
    from jsonb_array_elements(coalesce(p_dead, '[]'::jsonb)) d;
end $$;

-- Delete the size-ledger rows the latest check found dead, and nothing else. Returns how many.
create or replace function public.clear_dead_drive_sizes()
  returns int
  language plpgsql security definer set search_path = public
as $$
declare
  v_shelter uuid := current_shelter_id();
  v_n int;
begin
  if not coalesce((select has_permission('files.dead_links', 'edit')), false) then
    raise exception 'drive_links.not_allowed' using errcode = '42501';
  end if;
  delete from drive_file_sizes f
   where f.shelter_id = v_shelter
     and f.drive_file_id in (select d.dead_drive_id from drive_dead_links d
                              where d.shelter_id = v_shelter and d.kind = 'ledger' and d.table_name = 'drive_file_sizes');
  get diagnostics v_n = row_count;
  delete from drive_dead_links d where d.shelter_id = v_shelter and d.kind = 'ledger';
  return v_n;
end $$;

revoke all on function public.drive_ids_stored(uuid), public.record_drive_link_check(uuid, int, int, jsonb),
  public.clear_dead_drive_sizes() from public, anon, authenticated;
grant execute on function public.drive_ids_stored(uuid), public.record_drive_link_check(uuid, int, int, jsonb) to service_role;
grant execute on function public.clear_dead_drive_sizes() to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.clear_dead_drive_sizes() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
