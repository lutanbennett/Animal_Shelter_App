-- consumer: none (t2-t10 of #emhld will read it; nothing does yet)
--
-- #emhld t1. The holding area, SCHEMA HALF: files that arrive while a shelter's Drive is DISCONNECTED, kept in the PLATFORM's Drive until
-- the shelter reconnects. docs/decisions/2026-12-17-holding-area-schema.md.
--   drive_holding: one row per shelter: when the disconnection started (the 7-day limit counts from it), the size cap, the platform folder.
--   held_files:    one row per held file.
--   NO LOGIN READS EITHER. The one exception is held_files_summary(), a count for Admins (is_admin(); Admin sits outside the card system).
--   The two Drive id columns are deliberately NOT named *drive_file_id / *drive_folder_id: drive_ids_stored() (0555) and
--   check-drive-ids.mjs ask such columns of the SHELTER's Drive, and these files are in the platform's, so every one would read as dead.
--   The limits are enforced by a trigger on insert, so no route can forget them: disconnected, under 7 days, within the cap.
--   "Never connected" is decided by the app (neverConnected()), which never calls mark_drive_disconnected for such a shelter.
-- Re-runnable. TO UNDO, in a new file: drop the two tables and the four functions.

create table if not exists public.drive_holding (
  shelter_id uuid primary key default public.current_shelter_id() references public.shelters (id),
  -- null = connected (or never held anything). Set once per disconnection, cleared on reconnect.
  disconnected_since timestamptz,
  cap_bytes bigint not null default 209715200 check (cap_bytes > 0), -- 200 MB
  holding_folder_id text check (holding_folder_id is null or length(holding_folder_id) <= 200),
  -- t5: when the Admins were last mailed about this disconnection.
  alerted_at timestamptz
);
comment on table public.drive_holding is 'A shelter''s holding area (0561, #emhld): disconnection time, size cap, folder in the platform''s Drive.';

create table if not exists public.held_files (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  received_at timestamptz not null default now(),
  inbox text not null check (inbox in ('bills', 'medical', 'record')),
  email_from text check (email_from is null or length(email_from) <= 320),
  email_to text check (email_to is null or length(email_to) <= 320),
  email_subject text check (email_subject is null or length(email_subject) <= 500),
  -- '<Message-ID>#<n>' as in 0544, so one message arriving twice is held once.
  email_message_id text check (email_message_id is null or length(email_message_id) <= 1000),
  uploaded_by uuid references auth.users (id) on delete set null,
  file_name text check (file_name is null or length(file_name) <= 500),
  mime_type text check (mime_type is null or length(mime_type) <= 200),
  size_bytes bigint not null check (size_bytes >= 0),
  platform_file_id text not null check (length(platform_file_id) <= 200),
  -- waiting while filed_at is null. filed_to_id is the row it became.
  filed_at timestamptz,
  filed_to_id uuid,
  held_copy_deleted_at timestamptz,
  last_error text check (last_error is null or length(last_error) <= 1000),
  constraint held_files_deleted_only_once_filed check (held_copy_deleted_at is null or filed_at is not null)
);
comment on table public.held_files is 'Files waiting for a shelter''s Drive to be reconnected (0561, #emhld).';

create unique index if not exists held_files_email_message_idx on public.held_files (shelter_id, inbox, email_message_id) where email_message_id is not null;
create index if not exists held_files_waiting_idx on public.held_files (shelter_id, received_at) where filed_at is null;

-- The limits. Locks the shelter's drive_holding row, so two arrivals cannot both take the last of the cap.
create or replace function public.held_files_within_limits()
  returns trigger language plpgsql security invoker set search_path = public
as $$
declare h public.drive_holding; used bigint;
begin
  select * into h from drive_holding d where d.shelter_id = new.shelter_id for update;
  if h.disconnected_since is null then raise exception 'held_files.not_disconnected'; end if;
  if now() >= h.disconnected_since + interval '7 days' then raise exception 'held_files.expired'; end if;
  select coalesce(sum(f.size_bytes), 0) into used from held_files f where f.shelter_id = new.shelter_id and f.filed_at is null;
  if used + new.size_bytes > h.cap_bytes then raise exception 'held_files.full'; end if;
  return new;
end $$;
drop trigger if exists held_files_limits on public.held_files;
create trigger held_files_limits before insert on public.held_files for each row execute function public.held_files_within_limits();

-- The app saw a connection that exists and does not work. Keeps the FIRST time; returns it.
create or replace function public.mark_drive_disconnected(p_shelter uuid)
  returns timestamptz language sql security invoker set search_path = public
as $$
  insert into drive_holding (shelter_id, disconnected_since) values (p_shelter, now())
  on conflict (shelter_id) do update set disconnected_since = coalesce(drive_holding.disconnected_since, excluded.disconnected_since)
  returning disconnected_since;
$$;

-- The app saw it working again. Held files stay: the drain files them.
create or replace function public.mark_drive_connected(p_shelter uuid)
  returns void language sql security invoker set search_path = public
as $$
  update drive_holding set disconnected_since = null, alerted_at = null where shelter_id = p_shelter and disconnected_since is not null;
$$;

-- What an Admin may see: numbers only, never a sender, subject or file. One row for an Admin of the shelter being served, none otherwise.
create or replace function public.held_files_summary()
  returns table (waiting int, waiting_bytes bigint, disconnected_since timestamptz, cap_bytes bigint)
  language sql stable security definer set search_path = public
as $$
  select (select count(*)::int from held_files f where f.shelter_id = s.id and f.filed_at is null),
         (select coalesce(sum(f.size_bytes), 0)::bigint from held_files f where f.shelter_id = s.id and f.filed_at is null),
         h.disconnected_since, h.cap_bytes
    from (select current_shelter_id() as id) s
    left join drive_holding h on h.shelter_id = s.id
   where is_admin() and s.id is not null;
$$;

alter table public.drive_holding enable row level security;
revoke all on public.drive_holding from anon, authenticated, service_role;
grant select, insert, update, delete on public.drive_holding to service_role;
alter table public.held_files enable row level security;
revoke all on public.held_files from anon, authenticated, service_role;
grant select, insert, update, delete on public.held_files to service_role;

-- As 0404: no login holds a grant, so these match nothing today; if a grant is ever added by mistake a login still sees only its shelter.
do $$
declare t text; cmd text;
begin
  foreach t in array array['drive_holding', 'held_files'] loop
    foreach cmd in array array['select', 'update', 'delete'] loop
      execute format('drop policy if exists %I on public.%I', 'shelter_scope_' || cmd, t);
      execute format(
        'create policy %I on public.%I as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
        'shelter_scope_' || cmd, t, cmd);
    end loop;
  end loop;
end $$;

revoke all on function public.held_files_within_limits(), public.mark_drive_disconnected(uuid), public.mark_drive_connected(uuid),
  public.held_files_summary() from public, anon, authenticated;
grant execute on function public.held_files_within_limits(), public.mark_drive_disconnected(uuid), public.mark_drive_connected(uuid) to service_role;
grant execute on function public.held_files_summary() to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select on public.drive_holding, public.held_files to rls_definer;
    drop policy if exists definer_all on public.drive_holding;
    create policy definer_all on public.drive_holding for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.held_files;
    create policy definer_all on public.held_files for all to rls_definer using (true) with check (true);
    alter function public.held_files_summary() owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
