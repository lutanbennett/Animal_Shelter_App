-- consumer: src/app/management/drive-links/page.tsx, src/app/management/drive-links/actions.ts
--
-- #dlnkc t3 and #drvid t5. Resolve a dead Drive link from the page (repoint it, or remove it keeping what was there),
-- and hold the list of files the Pi's mirror still has after Drive lost them.
--   repoint_dead_drive_link() / remove_dead_drive_link(): files.dead_links at edit, the same as clear_dead_drive_sizes().
--   drive_removed_links: what a removal took away (the whole row), so the old id is never lost.
--   drive_mirror_gone: written by scripts/pi/drive-mirror.mjs (service role), read with files.dead_links at read.
-- The RPCs act only on a dead link the last check listed (authenticated cannot write that table), never on a size-ledger
-- row or a shelter's own root folder. Re-runnable.
-- TO UNDO: drop the two functions and the two tables, and restore attachments_update_folder_guard from 0278.

create table if not exists public.drive_removed_links (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id) on delete cascade,
  table_name text not null,
  column_name text not null,
  row_id text,
  -- Not named *drive_file_id on purpose: the nightly walk would check it and report it as dead again.
  old_drive_id text not null,
  old_row jsonb not null,
  removed_by uuid,
  removed_at timestamptz not null default now()
);
comment on table public.drive_removed_links is 'Links removed from the Drive links page, with the row as it was (0562, #dlnkc). Never cleared.';

create table if not exists public.drive_mirror_gone (
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id) on delete cascade,
  gone_drive_id text not null,
  path text not null,
  gone_at timestamptz not null,
  reported_at timestamptz not null default now(),
  primary key (shelter_id, gone_drive_id)
);
comment on table public.drive_mirror_gone is 'Files gone from Drive that the Pi mirror still holds (0562, #drvid). Replaced by the Pi each night.';

alter table public.drive_removed_links enable row level security;
revoke all on public.drive_removed_links from anon, authenticated, service_role;
grant select on public.drive_removed_links to authenticated, service_role;
drop policy if exists drive_removed_links_read on public.drive_removed_links;
create policy drive_removed_links_read on public.drive_removed_links for select to authenticated
  using ((select public.has_permission('files.dead_links', 'read')));
drop policy if exists shelter_scope_select on public.drive_removed_links;
create policy shelter_scope_select on public.drive_removed_links as restrictive for select to authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());

alter table public.drive_mirror_gone enable row level security;
revoke all on public.drive_mirror_gone from anon, authenticated, service_role;
grant select on public.drive_mirror_gone to authenticated;
grant select, insert, update, delete on public.drive_mirror_gone to service_role;
drop policy if exists drive_mirror_gone_read on public.drive_mirror_gone;
create policy drive_mirror_gone_read on public.drive_mirror_gone for select to authenticated
  using ((select public.has_permission('files.dead_links', 'read')));
drop policy if exists shelter_scope_select on public.drive_mirror_gone;
create policy shelter_scope_select on public.drive_mirror_gone as restrictive for select to authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select, insert, update, delete on public.drive_removed_links, public.drive_mirror_gone to rls_definer;
    drop policy if exists definer_all on public.drive_removed_links;
    create policy definer_all on public.drive_removed_links for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.drive_mirror_gone;
    create policy definer_all on public.drive_mirror_gone for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- Point every row holding the dead id (the listed row, or every holder where the table has no id) at p_new_id.
-- The app asks Drive about p_new_id before calling this; the database cannot.
create or replace function public.repoint_dead_drive_link(p_dead_id uuid, p_new_id text)
  returns void
  language plpgsql security definer set search_path = public
as $$
declare
  v_shelter uuid := current_shelter_id();
  d drive_dead_links%rowtype;
  v_new text := btrim(coalesce(p_new_id, ''));
  v_where text;
  v_n int;
begin
  if not coalesce((select has_permission('files.dead_links', 'edit')), false) then
    raise exception 'drive_links.not_allowed' using errcode = '42501';
  end if;
  select * into d from drive_dead_links x where x.id = p_dead_id and x.shelter_id = v_shelter;
  if not found or d.kind <> 'app_link' or d.table_name = 'shelters' then
    raise exception 'drive_links.not_found' using errcode = 'P0001';
  end if;
  if v_new !~ '^[A-Za-z0-9_-]{10,200}$' or v_new = d.dead_drive_id then
    raise exception 'drive_links.bad_id' using errcode = 'P0001';
  end if;
  v_where := format('shelter_id = %L and %I = %L', v_shelter, d.column_name, d.dead_drive_id)
             || case when d.row_id is null then '' else format(' and id::text = %L', d.row_id) end;
  -- A dead link is a broken pointer, not an edit of a deceased resident's record.
  perform set_config('app.deceased_lock_bypass', 'on', true);
  perform set_config('app.dead_link_repair', 'on', true);
  begin
    execute format('update public.%I set %I = %L where %s', d.table_name, d.column_name, v_new, v_where);
    get diagnostics v_n = row_count;
  exception when unique_violation then
    raise exception 'drive_links.in_use' using errcode = 'P0001';
  end;
  perform set_config('app.dead_link_repair', '', true);
  perform set_config('app.deceased_lock_bypass', '', true);
  if v_n = 0 then
    raise exception 'drive_links.changed' using errcode = 'P0001';
  end if;
  delete from drive_dead_links x where x.id = d.id;
end $$;

-- Take the dead link off its record. Where the column may be empty it is emptied; where the record IS the file (an
-- attachment, a photo) the row is deleted. Either way the whole row is kept in drive_removed_links first.
create or replace function public.remove_dead_drive_link(p_dead_id uuid)
  returns void
  language plpgsql security definer set search_path = public
as $$
declare
  v_shelter uuid := current_shelter_id();
  d drive_dead_links%rowtype;
  v_where text;
  v_nullable boolean;
  v_n int;
begin
  if not coalesce((select has_permission('files.dead_links', 'edit')), false) then
    raise exception 'drive_links.not_allowed' using errcode = '42501';
  end if;
  select * into d from drive_dead_links x where x.id = p_dead_id and x.shelter_id = v_shelter;
  if not found or d.kind <> 'app_link' or d.table_name = 'shelters' then
    raise exception 'drive_links.not_found' using errcode = 'P0001';
  end if;
  v_where := format('shelter_id = %L and %I = %L', v_shelter, d.column_name, d.dead_drive_id)
             || case when d.row_id is null then '' else format(' and id::text = %L', d.row_id) end;
  select c.is_nullable = 'YES' into v_nullable from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = d.table_name and c.column_name = d.column_name;
  execute format(
    'insert into public.drive_removed_links (shelter_id, table_name, column_name, row_id, old_drive_id, old_row, removed_by)
     select %L, %L, %L, %L, %L, to_jsonb(t), auth.uid() from public.%I t where %s',
    v_shelter, d.table_name, d.column_name, d.row_id, d.dead_drive_id, d.table_name, v_where);
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception 'drive_links.changed' using errcode = 'P0001';
  end if;
  perform set_config('app.deceased_lock_bypass', 'on', true);
  if v_nullable then
    execute format('update public.%I set %I = null where %s', d.table_name, d.column_name, v_where);
  else
    execute format('delete from public.%I where %s', d.table_name, v_where);
  end if;
  perform set_config('app.deceased_lock_bypass', '', true);
  delete from drive_dead_links x where x.id = d.id;
end $$;

revoke all on function public.repoint_dead_drive_link(uuid, text), public.remove_dead_drive_link(uuid) from public, anon, authenticated;
grant execute on function public.repoint_dead_drive_link(uuid, text), public.remove_dead_drive_link(uuid) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.repoint_dead_drive_link(uuid, text) owner to rls_definer;
    alter function public.remove_dead_drive_link(uuid) owner to rls_definer;
  end if;
end $$;

-- The resident-photo guard (0278) is restrictive, so it also binds rls_definer. Let repoint_dead_drive_link() alone past
-- it: it raises the flag, and only code running as rls_definer counts (a login cannot be that role).
drop policy if exists attachments_update_folder_guard on public.attachments;
create policy attachments_update_folder_guard on public.attachments as restrictive for update to authenticated
  with check (
    (current_user = 'rls_definer' and current_setting('app.dead_link_repair', true) = 'on'
      and (select public.has_permission('files.dead_links', 'edit')))
    or owner_type <> 'resident'::attachment_owner_type
    or case
      when lower(btrim(coalesce(sub_folder, ''), E' \t\r\n\f\x0B')) = 'medical' then (select public.has_permission('photos.medical_add'))
      else (select public.can_publish_resident_photos()) or (select public.can_approve_photos())
    end
  );

notify pgrst, 'reload schema';
