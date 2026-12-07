-- consumer: src/app/admin/status/health-tiles.tsx, src/lib/storage/file-sizes.ts, src/app/platform/page.tsx, src/app/platform/actions.ts, scripts/backfill-file-sizes.mjs
--
-- #shqta: a shelter on the platform's storage sees its own allocation. A GAUGE, NOT A LIMIT: nothing here is read by any
-- upload path, and nothing refuses, archives, deletes or emails.
-- 1. shelters.storage_allocation_bytes (50 GB) and storage_counted_at (when the last full walk of the Drive tree finished).
-- 2. drive_file_sizes: one row per Drive file the app holds, whatever table points at it. Written by the server only.
-- 3. storage_usage() and storage_breakdown() for the shelter's Admin; product_admin_storage() and
--    product_admin_set_storage_allocation() for the platform console.
-- Re-runnable. TO UNDO: drop the four functions, the table and the two columns.

alter table public.shelters add column if not exists storage_allocation_bytes bigint not null default 53687091200
  check (storage_allocation_bytes > 0);
alter table public.shelters add column if not exists storage_counted_at timestamptz;

create table if not exists public.drive_file_sizes (
  drive_file_id text primary key,
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id) on delete cascade,
  size_bytes bigint not null check (size_bytes >= 0),
  -- When the file arrived in Drive.
  added_at timestamptz not null default now()
);
create index if not exists drive_file_sizes_shelter_idx on public.drive_file_sizes (shelter_id, added_at);
comment on table public.drive_file_sizes is
  'Bytes of each file the app holds in Drive (0496, #shqta). A measure only: nothing refuses an upload because of it.';

alter table public.drive_file_sizes enable row level security;
revoke all on public.drive_file_sizes from anon, authenticated, service_role;
grant select on public.drive_file_sizes to authenticated;
grant select, insert, update, delete on public.drive_file_sizes to service_role;

drop policy if exists drive_file_sizes_read on public.drive_file_sizes;
create policy drive_file_sizes_read on public.drive_file_sizes for select to authenticated
  using ((select public.is_admin()) or (select public.has_permission('files.browse', 'read')));

drop policy if exists shelter_scope_select on public.drive_file_sizes;
create policy shelter_scope_select on public.drive_file_sizes as restrictive for select to authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.drive_file_sizes to rls_definer;
    drop policy if exists definer_all on public.drive_file_sizes;
    create policy definer_all on public.drive_file_sizes for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- The acting shelter's own figures. on_platform is the same decision as decideCredentials(): flagged, and no live row of its own.
create or replace function public.storage_usage()
returns table (on_platform boolean, allocation_bytes bigint, used_bytes bigint, added_30d_bytes bigint, counted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.uses_environment_google
           and not exists (select 1 from public.shelter_drive_credentials c where c.shelter_id = s.id and not coalesce(c.staged, false)),
         s.storage_allocation_bytes,
         coalesce((select sum(f.size_bytes) from public.drive_file_sizes f where f.shelter_id = s.id), 0)::bigint,
         coalesce((select sum(f.size_bytes) from public.drive_file_sizes f
                   where f.shelter_id = s.id and f.added_at > now() - interval '30 days'), 0)::bigint,
         s.storage_counted_at
  from public.shelters s
  where s.id = public.current_shelter_id() and public.is_admin();
$$;

-- Where the bytes are, over the card-governed file_index (security invoker: it can show no file the caller cannot read).
create or replace function public.storage_breakdown()
returns table (area text, year int, size_bytes bigint)
language sql
stable
security invoker
-- Not empty: the policies under file_index call functions by unqualified name.
set search_path = public
as $$
  select i.area, extract(year from coalesce(i.date_taken::timestamp, i.uploaded_at::timestamp))::int, sum(f.size_bytes)::bigint
  from (select distinct on (drive_file_id) drive_file_id, area, date_taken, uploaded_at from public.file_index order by drive_file_id, uploaded_at) i
  join public.drive_file_sizes f on f.drive_file_id = i.drive_file_id
  group by 1, 2
  order by 3 desc;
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
           s.uses_environment_google
             and not exists (select 1 from public.shelter_drive_credentials c where c.shelter_id = s.id and not coalesce(c.staged, false)),
           s.storage_allocation_bytes,
           coalesce((select sum(f.size_bytes) from public.drive_file_sizes f where f.shelter_id = s.id), 0)::bigint,
           coalesce((select sum(f.size_bytes) from public.drive_file_sizes f
                     where f.shelter_id = s.id and f.added_at > now() - interval '30 days'), 0)::bigint,
           s.storage_counted_at
    from public.shelters s where s.id = v_id;
  end loop;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end $$;

create or replace function public.product_admin_set_storage_allocation(p_shelter uuid, p_bytes bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_hdr text;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if p_bytes is null or p_bytes <= 0 then raise exception 'allocation must be more than zero' using errcode = '22023'; end if;
  v_hdr := current_setting('request.headers', true);
  perform set_config('request.headers', json_build_object('x-shelter-id', p_shelter::text)::text, true);
  update public.shelters set storage_allocation_bytes = p_bytes where id = p_shelter;
  if not found then raise exception 'no such shelter' using errcode = '22023'; end if;
  perform set_config('request.headers', coalesce(v_hdr, ''), true);
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.storage_usage() owner to rls_definer;
    alter function public.product_admin_storage() owner to rls_definer;
    alter function public.product_admin_set_storage_allocation(uuid, bigint) owner to rls_definer;
  end if;
end $$;

revoke all on function public.storage_usage(), public.storage_breakdown(), public.product_admin_storage(),
  public.product_admin_set_storage_allocation(uuid, bigint) from public, anon;
grant execute on function public.storage_usage(), public.storage_breakdown(), public.product_admin_storage(),
  public.product_admin_set_storage_allocation(uuid, bigint) to authenticated, service_role;

notify pgrst, 'reload schema';
