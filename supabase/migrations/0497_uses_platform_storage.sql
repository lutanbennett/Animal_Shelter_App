-- consumer: src/app/admin/status/health-tiles.tsx, src/app/platform/page.tsx, src/app/platform/actions.ts, scripts/backfill-file-sizes.mjs
--
-- #shqta fix: whose storage a shelter's files sit on is SAID, not guessed. 0496 read it from uses_environment_google with no
-- connection row of its own, but the move to the platform account (drive-move-to-platform-account.mjs) writes such a row, so
-- the shelter it was built for read as being on its own Google. The product administrator now ticks it on the console.
-- It chooses which figure a shelter is shown; it grants nothing and no upload reads it.
-- Re-runnable. TO UNDO: re-apply 0496's storage_usage() and product_admin_storage(), drop the new function and column.

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'shelters' and column_name = 'uses_platform_storage') then
    alter table public.shelters add column uses_platform_storage boolean not null default false;
    -- Once only, so a later untick is never undone by a re-run: the shelters already moved onto the platform account
    -- (docs/decisions/2026-12-06-drive-move-to-platform-account.md).
    update public.shelters s set uses_platform_storage = true
    where exists (select 1 from public.shelter_drive_credentials c
                  where c.shelter_id = s.id and not coalesce(c.staged, false) and lower(c.drive_account_email) = 'cooperjaidee09@gmail.com');
  end if;
end $$;

create or replace function public.storage_usage()
returns table (on_platform boolean, allocation_bytes bigint, used_bytes bigint, added_30d_bytes bigint, counted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.uses_platform_storage,
         s.storage_allocation_bytes,
         coalesce((select sum(f.size_bytes) from public.drive_file_sizes f where f.shelter_id = s.id), 0)::bigint,
         coalesce((select sum(f.size_bytes) from public.drive_file_sizes f
                   where f.shelter_id = s.id and f.added_at > now() - interval '30 days'), 0)::bigint,
         s.storage_counted_at
  from public.shelters s
  where s.id = public.current_shelter_id() and public.is_admin();
$$;

create or replace function public.product_admin_storage()
returns table (shelter_id uuid, on_platform boolean, allocation_bytes bigint, used_bytes bigint, added_30d_bytes bigint, counted_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare v_hdr text; v_ids uuid[]; v_id uuid;
begin
  if not public.is_product_admin() then return; end if;
  v_hdr := current_setting('request.headers', true);
  select array_agg(s0.id) into v_ids from public.shelters s0;
  foreach v_id in array coalesce(v_ids, '{}'::uuid[]) loop
    perform set_config('request.headers', json_build_object('x-shelter-id', v_id::text)::text, true);
    return query
    select s.id,
           s.uses_platform_storage,
           s.storage_allocation_bytes,
           coalesce((select sum(f.size_bytes) from public.drive_file_sizes f where f.shelter_id = s.id), 0)::bigint,
           coalesce((select sum(f.size_bytes) from public.drive_file_sizes f
                     where f.shelter_id = s.id and f.added_at > now() - interval '30 days'), 0)::bigint,
           s.storage_counted_at
    from public.shelters s where s.id = v_id;
  end loop;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end $$;

create or replace function public.product_admin_set_platform_storage(p_shelter uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if p_on is null then raise exception 'say yes or no' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  update public.shelters set uses_platform_storage = p_on where id = p_shelter;
  if not found then raise exception 'no such shelter' using errcode = '22023'; end if;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.product_admin_set_platform_storage(uuid, boolean) owner to rls_definer;
  end if;
end $$;

revoke all on function public.product_admin_set_platform_storage(uuid, boolean) from public, anon;
grant execute on function public.product_admin_set_platform_storage(uuid, boolean) to authenticated, service_role;

notify pgrst, 'reload schema';
