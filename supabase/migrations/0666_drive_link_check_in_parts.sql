-- consumer: src/lib/drive-links/run.ts
--
-- #stkjb t2. The dead Drive link check works in parts, because one Worker tick cannot ask about every file.
--   drive_link_progress: one row a shelter while a pass is under way (where it got to, and what it has found so far).
--     No row means no pass is under way; a finished pass is the row in drive_link_checks.
--   drive_ids_slice(): the next ids after a place, in ONE request (the tick shares 50).
--   record_drive_link_check() now also removes the progress row, so finishing is one request.
--   Service role only: no login reads or writes either. Grants nothing to anyone.
-- Re-runnable. TO UNDO: drop drive_ids_slice(), drive_link_progress, and re-run record_drive_link_check() from 0555.

create table if not exists public.drive_link_progress (
  shelter_id uuid primary key default public.current_shelter_id() references public.shelters (id) on delete cascade,
  started_at timestamptz not null default now(),
  -- The last id asked, in "C" order. An id added below it waits for the next pass.
  after_id text not null,
  ids_asked int not null default 0 check (ids_asked >= 0),
  ids_unasked int not null default 0 check (ids_unasked >= 0),
  -- The dead ids so far, in the shape record_drive_link_check() takes.
  dead jsonb not null default '[]'::jsonb
);
comment on table public.drive_link_progress is 'Where the dead Drive link check has got to in a pass (0666, #stkjb). Gone when the pass finishes.';

alter table public.drive_link_progress enable row level security;
revoke all on public.drive_link_progress from anon, authenticated, service_role;
grant select, insert, update, delete on public.drive_link_progress to service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.drive_link_progress to rls_definer;
    drop policy if exists definer_all on public.drive_link_progress;
    create policy definer_all on public.drive_link_progress for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- The next p_limit distinct ids after p_after, with every row that stores each. `remaining` counts the distinct ids
-- after p_after, this slice included.
create or replace function public.drive_ids_slice(p_shelter uuid, p_after text, p_limit int)
  returns jsonb
  language sql stable security invoker set search_path = public
as $$
  with s as materialized (
    select x.table_name, x.column_name, x.row_id, x.drive_id
      from drive_ids_stored(p_shelter) x
     where x.drive_id collate "C" > coalesce(p_after, '') collate "C"
  ), ids as (
    select distinct s.drive_id collate "C" as drive_id from s order by 1 limit greatest(p_limit, 0)
  )
  select jsonb_build_object(
    'remaining', (select count(distinct s.drive_id) from s),
    'rows', coalesce((select jsonb_agg(to_jsonb(s) order by s.drive_id collate "C", s.table_name, s.row_id)
                        from s where s.drive_id in (select i.drive_id from ids i)), '[]'::jsonb))
$$;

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
  delete from drive_link_progress p where p.shelter_id = p_shelter;
end $$;

revoke all on function public.drive_ids_slice(uuid, text, int), public.record_drive_link_check(uuid, int, int, jsonb)
  from public, anon, authenticated;
grant execute on function public.drive_ids_slice(uuid, text, int), public.record_drive_link_check(uuid, int, int, jsonb) to service_role;

notify pgrst, 'reload schema';
