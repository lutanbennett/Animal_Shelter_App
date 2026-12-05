-- consumer: src/app/platform/actions.ts, src/app/platform/ProductAdminPanel.tsx, scripts/pi/shelter-export-job.mjs
--
-- #noscr: a shelter's own export (scripts/shelter-export.mjs) is asked for in the platform console and performed later by a job on
-- the Pi, so no developer runs a script. docs/decisions/2026-12-05-shelter-export-job.md.
--
-- A NEW TABLE, not columns on trial_export_log: that table records a file that EXISTS (written by the script, once, after the fact);
-- this one records a file that does NOT yet exist (asked for, claimed, finished or failed). The job's export still writes its
-- trial_export_log row, so the sample-wipe press accepts it exactly as it accepts a hand-run export; the two are neighbours, not copies.
--
-- subject_shelter_id, not shelter_id, for the reason 0485 gives: this is a log about a shelter, not the shelter's own content.
-- No policy: only service_role (the Pi job) and the two product-admin functions below read or write it.
--
-- Additive and re-runnable. TO UNDO: drop function public.product_admin_request_shelter_export(uuid, boolean);
-- drop function public.product_admin_shelter_export_requests(uuid); drop table public.shelter_export_requests;

create table if not exists public.shelter_export_requests (
  id uuid primary key default gen_random_uuid(),
  subject_shelter_id uuid not null references public.shelters(id) on delete cascade,
  requested_by uuid,
  requested_at timestamptz not null default now(),
  readable boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'claimed', 'done', 'failed')),
  claimed_at timestamptz,
  finished_at timestamptz,
  file_path text,
  rows_exported int,
  error text
);
-- one open request per shelter: asking twice before the first is performed would write the same file twice
create unique index if not exists shelter_export_requests_one_open_idx
  on public.shelter_export_requests (subject_shelter_id) where status in ('pending', 'claimed');
alter table public.shelter_export_requests enable row level security;
revoke all on public.shelter_export_requests from public, anon, authenticated;
grant select, insert, update on public.shelter_export_requests to service_role; -- the Pi job claims and finishes rows; no login reads the table

-- The press: a product administrator at aal2 asks for the export of one shelter.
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
  insert into public.shelter_export_requests (subject_shelter_id, requested_by, readable)
    values (p_shelter, auth.uid(), coalesce(p_readable, false)) returning id into v_id;
  return v_id;
end;
$$;

-- What the console shows beside the press: the latest few requests for one shelter. The file path is a place on the Pi, not a secret.
create or replace function public.product_admin_shelter_export_requests(p_shelter uuid)
returns table (id uuid, requested_at timestamptz, readable boolean, status text, finished_at timestamptz, file_path text, rows_exported int, error text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  return query
    select r.id, r.requested_at, r.readable, r.status, r.finished_at, r.file_path, r.rows_exported, r.error
      from public.shelter_export_requests r
     where r.subject_shelter_id = p_shelter
     order by r.requested_at desc limit 5;
end;
$$;

-- NOT re-owned by rls_definer, for 0485's reason: the table has row security and no policy, which rls_definer does not bypass.
revoke all on function public.product_admin_request_shelter_export(uuid, boolean), public.product_admin_shelter_export_requests(uuid) from public, anon;
grant execute on function public.product_admin_request_shelter_export(uuid, boolean), public.product_admin_shelter_export_requests(uuid) to authenticated, service_role;
