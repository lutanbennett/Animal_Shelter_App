-- consumer: src/app/platform/actions.ts, src/app/platform/ProductAdminPanel.tsx, scripts/pi/shelter-export-job.mjs, scripts/shelter-export.mjs
--
-- #shkey reopened: the export the console asks for is PLAIN files, uploaded to a private bucket, downloaded by the product
-- administrator or by whoever holds a single-use link. Nothing is decrypted by anyone. docs/decisions/2026-12-07-shelter-leave-export.md.
--
-- The bucket has no storage.objects policy, so anon and authenticated cannot read, write or list it: only the service role (the Pi
-- job that uploads and deletes, and the app's download routes after one of the functions below has said yes) touches it.
-- The link is a random token made by the app; only its SHA-256 is stored. Each file can be taken once per link.
--
-- Additive and re-runnable. TO UNDO: drop the functions new here, the new columns, then the bucket's objects and the bucket; re-run 0487.

insert into storage.buckets (id, name, public) values ('shelter-exports', 'shelter-exports', false)
on conflict (id) do update set public = false;

alter table public.shelter_export_requests
  add column if not exists plain boolean not null default false,
  add column if not exists files text[] not null default '{}',     -- object names under <request id>/
  add column if not exists expires_at timestamptz,
  add column if not exists purged_at timestamptz,                  -- the stored copy has been deleted
  add column if not exists link_token_hash text,
  add column if not exists link_used text[] not null default '{}',
  add column if not exists link_last_used_at timestamptz;
create unique index if not exists shelter_export_requests_link_idx
  on public.shelter_export_requests (link_token_hash) where link_token_hash is not null;

-- The press now asks for plain files: always both the database file and the spreadsheets.
create or replace function public.product_admin_request_shelter_export(p_shelter uuid, p_readable boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.shelters where id = p_shelter) then raise exception 'no such shelter' using errcode = '22023'; end if;
  if exists (select 1 from public.shelter_export_requests where subject_shelter_id = p_shelter and status in ('pending', 'claimed')) then
    raise exception 'an export of this shelter is already asked for' using errcode = 'XR001';
  end if;
  insert into public.shelter_export_requests (subject_shelter_id, requested_by, readable, plain)
    values (p_shelter, auth.uid(), true, true) returning id into v_id;
  return v_id;
end;
$$;

-- A new name rather than a changed return type, so the console running today keeps working until it is deployed.
create or replace function public.product_admin_shelter_exports(p_shelter uuid)
returns table (id uuid, requested_at timestamptz, plain boolean, status text, finished_at timestamptz, file_path text, rows_exported int,
               error text, files text[], expires_at timestamptz, purged_at timestamptz, has_link boolean, link_used text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  return query
    select r.id, r.requested_at, r.plain, r.status, r.finished_at, r.file_path, r.rows_exported, r.error,
           r.files, r.expires_at, r.purged_at, r.link_token_hash is not null, r.link_used
      from public.shelter_export_requests r
     where r.subject_shelter_id = p_shelter
     order by r.requested_at desc limit 5;
end;
$$;

-- The product administrator's own download: answers the object path, or refuses.
create or replace function public.product_admin_shelter_export_file(p_request uuid, p_file text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  return (select r.id::text || '/' || p_file from public.shelter_export_requests r
           where r.id = p_request and p_file = any (r.files) and r.purged_at is null and r.expires_at > now());
end;
$$;

-- Make (or replace) the link for a ready export. A new link starts unused, so a failed download is put right by making another.
create or replace function public.product_admin_set_shelter_export_link(p_request uuid, p_token_hash text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare v_expires timestamptz;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'bad token hash' using errcode = '22023'; end if;
  update public.shelter_export_requests
     set link_token_hash = p_token_hash, link_used = '{}', link_last_used_at = null
   where id = p_request and status = 'done' and plain and purged_at is null and expires_at > now()
  returning expires_at into v_expires;
  if v_expires is null then raise exception 'there is no file to link to' using errcode = 'XR002'; end if;
  return v_expires;
end;
$$;

-- What the link's page shows. service_role only: the app's route hashes the token it was given.
create or replace function public.shelter_export_link_files(p_token_hash text)
returns table (shelter_name text, file text, used boolean, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.name, f, f = any (r.link_used), r.expires_at
    from public.shelter_export_requests r
    join public.shelters s on s.id = r.subject_shelter_id
    cross join lateral unnest(r.files) as f
   where r.link_token_hash = p_token_hash and r.status = 'done' and r.purged_at is null and r.expires_at > now()
   order by f;
$$;

-- Take one file through the link. One statement, so two presses at once cannot both get it. Null = refused.
create or replace function public.shelter_export_link_claim(p_token_hash text, p_file text)
returns text
language sql
security definer
set search_path = ''
as $$
  update public.shelter_export_requests r
     set link_used = r.link_used || p_file, link_last_used_at = now()
   where r.link_token_hash = p_token_hash and r.status = 'done' and r.purged_at is null and r.expires_at > now()
     and p_file = any (r.files) and not (p_file = any (r.link_used))
  returning r.id::text || '/' || p_file;
$$;

revoke all on function public.product_admin_request_shelter_export(uuid, boolean), public.product_admin_shelter_exports(uuid),
  public.product_admin_shelter_export_file(uuid, text), public.product_admin_set_shelter_export_link(uuid, text),
  public.shelter_export_link_files(text), public.shelter_export_link_claim(text, text) from public, anon, authenticated;
grant execute on function public.product_admin_request_shelter_export(uuid, boolean), public.product_admin_shelter_exports(uuid),
  public.product_admin_shelter_export_file(uuid, text), public.product_admin_set_shelter_export_link(uuid, text) to authenticated, service_role;
grant execute on function public.shelter_export_link_files(text), public.shelter_export_link_claim(text, text) to service_role;
