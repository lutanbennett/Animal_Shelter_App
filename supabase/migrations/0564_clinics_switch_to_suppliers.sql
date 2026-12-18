-- consumer: src/app/management/clinics/actions.ts, src/app/management/clinics/page.tsx, src/app/clinics/page.tsx, src/app/clinic-visits/new/page.tsx
-- #orgcl t3 (the switch) with t4: clinics move onto the one organisation record (suppliers.is_clinic + supplier_clinic_details).
-- Design: docs/decisions/2026-12-12-one-organisation-clinic-flagged-design.md, "Specification for the switch".
--
-- IT REFUSES TO RUN while any clinics row has no entry in clinic_id_map. Load it first:
--   node scripts/load-clinic-pairing.mjs [--env uat|production]   (reads the gitignored .local/orgcl-pairing.<env>.json)
-- No organisation name is in this file. MERGES AND RELEASES WITH ITS APP HALF: the old app's clinic writes stop working.
-- The old rows are kept (dropped a release later) as private.clinics_pre_0564; `public.clinics` becomes a read-only view over
-- suppliers, so an old release's reads and embeds still work. Re-runnable: the copy runs only while clinics is a table.

create table if not exists public.clinic_id_map (
  clinic_id uuid primary key,
  org_id uuid unique,            -- null = no existing organisation: the clinic becomes a new supplier row, same id
  phone text,
  map_url text,
  address text
);
alter table public.clinic_id_map enable row level security;
revoke all on public.clinic_id_map from public, anon, authenticated;
grant select, insert, update, delete on public.clinic_id_map to service_role;

-- The convention every RLS table follows (0375): the rls_definer role only, no login.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.clinic_id_map;
    create policy definer_all on public.clinic_id_map for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- supplier_clinic_details.name: a copy of suppliers.name, so the label registry (which reads `name` and `labels` from
-- the registered table) can register the sub table where name_th and labels live. Kept by the triggers below.
alter table public.supplier_clinic_details add column if not exists name text;

-- ---------------------------------------------------------------------------
-- 1. Copy and repoint (once)
-- ---------------------------------------------------------------------------
alter table public.clinic_visits add column if not exists clinic_flag boolean not null generated always as (true) stored;
alter table public.doctor_clinics add column if not exists clinic_flag boolean not null generated always as (true) stored;
alter table public.bulk_appointments add column if not exists clinic_flag boolean not null generated always as (true) stored;

-- Registered before the copy: label_sources keys onto it.
insert into public.translatable_labels (table_name, column_name, th_column, label_group, optional)
values ('supplier_clinic_details', 'name', 'name_th', 'setup_lists', true)
on conflict do nothing;

do $$
declare
  v_unmapped int;
  v_bad int;
  c record;
  v_org uuid;
  v_details uuid;
  v_extra text;
  t text;
  off text[];
  g text;
begin
  if not exists (select 1 from pg_class where oid = to_regclass('public.clinics') and relkind = 'r') then
    return;
  end if;

  select count(*) into v_unmapped from public.clinics cl
   where not exists (select 1 from public.clinic_id_map m where m.clinic_id = cl.id);
  if v_unmapped > 0 then
    raise exception 'clinic_id_map has no entry for % clinic(s): run scripts/load-clinic-pairing.mjs first', v_unmapped;
  end if;
  select count(*) into v_bad from public.clinics cl
    join public.clinic_id_map m on m.clinic_id = cl.id
   where m.org_id is not null
     and not exists (select 1 from public.suppliers s where s.id = m.org_id and s.shelter_id = cl.shelter_id);
  if v_bad > 0 then
    raise exception 'clinic_id_map names an organisation that does not exist in the clinic''s shelter for % clinic(s)', v_bad;
  end if;

  -- The repoint is not an edit by anyone: the visits' doctor, calendar and deceased-lock triggers stay quiet.
  foreach t in array array['clinic_visits', 'bulk_appointments', 'doctor_clinics'] loop
    off := array(select tgname::text from pg_trigger
                  where tgrelid = format('public.%I', t)::regclass and not tgisinternal and tgenabled = 'O'
                    and tgname in ('clinic_visits_calendar_dirty', 'clinic_visits_link_doctor', 'clinic_visits_deceased_lock'));
    foreach g in array off loop
      execute format('alter table public.%I disable trigger %I', t, g);
    end loop;
  end loop;

  alter table public.clinic_visits drop constraint if exists clinic_visits_clinic_id_fkey;
  alter table public.bulk_appointments drop constraint if exists bulk_appointments_clinic_id_fkey;
  alter table public.doctor_clinics drop constraint if exists doctor_clinics_clinic_id_fkey;

  for c in
    select cl.*, m.org_id, m.phone as m_phone, m.map_url as m_map_url, m.address as m_address
      from public.clinics cl join public.clinic_id_map m on m.clinic_id = cl.id
     order by cl.id
  loop
    v_org := coalesce(c.org_id, c.id);
    if c.org_id is null then
      insert into public.suppliers (id, shelter_id, name, created_at, is_clinic, phone, map_url, address)
      values (c.id, c.shelter_id, c.name, c.created_at, true, c.m_phone, c.m_map_url, c.m_address);
    else
      update public.suppliers s
         set is_clinic = true,
             phone = coalesce(s.phone, c.m_phone),
             map_url = coalesce(s.map_url, c.m_map_url),
             address = coalesce(s.address, c.m_address)
       where s.id = v_org;
    end if;

    -- Nothing typed on the clinic is lost: the free-text contact line is kept in the clinic notes unless it was
    -- split onto the organisation exactly.
    select nullif(concat_ws(E'\n',
             nullif(btrim(c.notes), ''),
             case when nullif(btrim(c.contact_info), '') is not null
                   and btrim(c.contact_info) is distinct from s.phone
                   and btrim(c.contact_info) is distinct from s.map_url
                   and btrim(c.contact_info) is distinct from s.address
                  then 'Contact: ' || btrim(c.contact_info) end), '')
      into v_extra
      from public.suppliers s where s.id = v_org;

    insert into public.supplier_clinic_details (supplier_id, shelter_id, name, labels, name_th, notes, created_at)
    values (v_org, c.shelter_id, (select name from public.suppliers where id = v_org), c.labels, c.name_th, v_extra, c.created_at)
    on conflict (supplier_id) do nothing;
    select id into v_details from public.supplier_clinic_details where supplier_id = v_org;

    -- Rows keyed by table name and row id move to the sub table's own id.
    update public.translations set table_name = 'supplier_clinic_details', row_id = v_details
     where table_name = 'clinics' and row_id = c.id;
    update public.label_sources set table_name = 'supplier_clinic_details', row_id = v_details::text
     where table_name = 'clinics' and row_id = c.id::text;
    update public.label_drafts set table_name = 'supplier_clinic_details', row_id = v_details::text
     where table_name = 'clinics' and row_id = c.id::text;

    if v_org <> c.id then
      -- New links first: clinic_visits_doctor_fk points at (clinic_id, doctor_id).
      insert into public.doctor_clinics (clinic_id, doctor_id, active, name_key, created_by, created_at, shelter_id)
        select v_org, d.doctor_id, d.active, d.name_key, d.created_by, d.created_at, d.shelter_id
          from public.doctor_clinics d where d.clinic_id = c.id;
      update public.clinic_visits set clinic_id = v_org where clinic_id = c.id;
      update public.bulk_appointments set clinic_id = v_org where clinic_id = c.id;
      delete from public.doctor_clinics where clinic_id = c.id;
    end if;
  end loop;

  foreach g in array array['clinic_visits_calendar_dirty', 'clinic_visits_link_doctor', 'clinic_visits_deceased_lock'] loop
    execute format('alter table public.clinic_visits enable trigger %I', g);
  end loop;

  drop trigger if exists aa_labels_sync on public.clinics;
  drop trigger if exists clinics_label_sources on public.clinics;
  create schema if not exists private;
  -- The old rows are kept, with no key to anything: a UAT refresh swaps shelters and must not be held by this copy.
  create table if not exists private.clinics_pre_0564 (
    id uuid primary key, name text not null, contact_info text, created_at timestamptz not null, notes text,
    name_th text, shelter_id uuid not null, labels jsonb not null);
  insert into private.clinics_pre_0564 (id, name, contact_info, created_at, notes, name_th, shelter_id, labels)
    select id, name, contact_info, created_at, notes, name_th, shelter_id, labels from public.clinics
    on conflict (id) do nothing;
  revoke all on private.clinics_pre_0564 from public, anon, authenticated;
  drop table public.clinics;
end $$;

alter table public.clinic_visits drop constraint if exists clinic_visits_clinic_fk;
alter table public.clinic_visits add constraint clinic_visits_clinic_fk
  foreign key (clinic_id, shelter_id, clinic_flag) references public.suppliers (id, shelter_id, is_clinic);
alter table public.bulk_appointments drop constraint if exists bulk_appointments_clinic_fk;
alter table public.bulk_appointments add constraint bulk_appointments_clinic_fk
  foreign key (clinic_id, shelter_id, clinic_flag) references public.suppliers (id, shelter_id, is_clinic);
alter table public.doctor_clinics drop constraint if exists doctor_clinics_clinic_fk;
alter table public.doctor_clinics add constraint doctor_clinics_clinic_fk
  foreign key (clinic_id, shelter_id, clinic_flag) references public.suppliers (id, shelter_id, is_clinic) on delete cascade;

-- ---------------------------------------------------------------------------
-- 2. Labels: the registry and the sync triggers move to the sub table
-- ---------------------------------------------------------------------------
delete from public.translatable_labels where table_name = 'clinics';

create or replace function public.supplier_clinic_details_name() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.name := (select s.name from public.suppliers s where s.id = new.supplier_id);
  return new;
end $$;
drop trigger if exists supplier_clinic_details_name on public.supplier_clinic_details;
create trigger supplier_clinic_details_name before insert or update on public.supplier_clinic_details
  for each row execute function public.supplier_clinic_details_name();

drop trigger if exists aa_labels_sync on public.supplier_clinic_details;
create trigger aa_labels_sync before insert or update on public.supplier_clinic_details
  for each row execute function private.sync_labels_th('name', 'name_th');
drop trigger if exists supplier_clinic_details_label_sources on public.supplier_clinic_details;
create trigger supplier_clinic_details_label_sources after insert or update or delete on public.supplier_clinic_details
  for each row execute function public.record_label_sources();

-- A flagged organisation always has its details row, and the copied name follows the organisation's. Invoker: whoever
-- may write suppliers may write the details (clinics.list or suppliers.directory).
create or replace function public.suppliers_clinic_details_follow() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.is_clinic then
    insert into public.supplier_clinic_details (supplier_id, shelter_id) values (new.id, new.shelter_id)
    on conflict (supplier_id) do nothing;
  end if;
  if tg_op = 'UPDATE' and new.name is distinct from old.name then
    update public.supplier_clinic_details set name = new.name where supplier_id = new.id;
  end if;
  return null;
end $$;
drop trigger if exists suppliers_clinic_details_follow on public.suppliers;
create trigger suppliers_clinic_details_follow after insert or update of name, is_clinic on public.suppliers
  for each row execute function public.suppliers_clinic_details_follow();

-- ---------------------------------------------------------------------------
-- 3. The read-only compatibility view (old releases' reads; no app code of this release reads it)
-- ---------------------------------------------------------------------------
create or replace view public.clinics with (security_invoker = true) as
  select s.id, s.name, nullif(concat_ws(', ', s.phone, s.address, s.map_url), '') as contact_info, s.created_at,
         d.notes, d.name_th, s.shelter_id, coalesce(d.labels, '{}'::jsonb) as labels, s.is_clinic
    from public.suppliers s
    left join public.supplier_clinic_details d on d.supplier_id = s.id
   where s.is_clinic;
revoke all on public.clinics from public, anon, authenticated;
grant select on public.clinics to authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    grant select on public.clinics, public.supplier_clinic_details to rls_definer;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Row rules on suppliers (from the live 0551 select and 0537 insert/update), and the column guard
-- ---------------------------------------------------------------------------
drop policy if exists suppliers_select_perm on public.suppliers;
create policy suppliers_select_perm on public.suppliers for select to authenticated using (
  (select has_permission('suppliers.directory', 'read'))
  or (select has_permission('stock.delivery'))
  or (select has_permission('stock.purchasing'))
  or (select has_permission('bills.all'))
  or (select has_permission('friends.manage'))
  or (select has_permission('friends.view'))
  or (select has_permission('merch.manage', 'read'))
  or (is_clinic and (select has_permission('clinics.list', 'read')))
);
drop policy if exists suppliers_insert_perm on public.suppliers;
create policy suppliers_insert_perm on public.suppliers for insert to authenticated with check (
  (select has_permission('suppliers.directory')) or (is_clinic and (select has_permission('clinics.list')))
);
drop policy if exists suppliers_update_perm on public.suppliers;
create policy suppliers_update_perm on public.suppliers for update to authenticated
  using ((select has_permission('suppliers.directory')) or (is_clinic and (select has_permission('clinics.list'))))
  with check ((select has_permission('suppliers.directory')) or (is_clinic and (select has_permission('clinics.list'))));

-- Row rules cannot limit columns: a clinics editor may change a clinic's name and contact details, not the columns
-- that decide money, mail or whether it is a clinic at all. remove_clinic() is the one door for the flag.
create or replace function public.suppliers_clinic_column_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.is_clinic is distinct from old.is_clinic
      or new.archived_at is distinct from old.archived_at
      or new.archived_by is distinct from old.archived_by
      or new.archive_reason is distinct from old.archive_reason
      or new.delivery_method is distinct from old.delivery_method
      or new.email_domains is distinct from old.email_domains)
     and not public.is_trusted_caller()
     and current_setting('app.clinic_remove', true) is distinct from 'on'
     and not coalesce(public.has_permission('suppliers.directory'), false)
     and not coalesce(public.has_permission('merch.manage'), false) then
    raise exception 'suppliers.column_not_allowed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
drop trigger if exists suppliers_clinic_column_guard on public.suppliers;
create trigger suppliers_clinic_column_guard before update on public.suppliers
  for each row execute function public.suppliers_clinic_column_guard();

-- Removing a clinic only takes the flag off; the organisation stays. The composite keys refuse it while any visit,
-- bulk appointment or doctor link exists.
create or replace function public.remove_clinic(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count int;
begin
  if not coalesce((select public.has_permission('clinics.list')), false) then
    raise exception 'clinics.remove_not_allowed' using errcode = 'insufficient_privilege';
  end if;
  perform set_config('app.clinic_remove', 'on', true);
  update public.suppliers set is_clinic = false
   where id = p_id and is_clinic and shelter_id = public.current_shelter_id();
  get diagnostics v_count = row_count;
  perform set_config('app.clinic_remove', '', true);
  if v_count = 0 then
    raise exception 'clinics.not_found' using errcode = 'no_data_found';
  end if;
end $$;
revoke all on function public.remove_clinic(uuid) from public, anon;
grant execute on function public.remove_clinic(uuid) to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.remove_clinic(uuid) owner to rls_definer;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Functions that read clinics, and the trial wipe's kept list
-- ---------------------------------------------------------------------------
create or replace function public.bill_visit_picker()
returns table(id uuid, resident_id uuid, appointment_date timestamp with time zone, clinic_name text, clinic_name_th text)
language sql stable security definer set search_path to 'public' as $function$
  select v.id, v.resident_id, v.appointment_date, s.name, d.name_th
    from clinic_visits v
    left join suppliers s on s.id = v.clinic_id
    left join supplier_clinic_details d on d.supplier_id = v.clinic_id
   where (select has_permission('bills.all')) and v.shelter_id = current_shelter_id()
     and v.archived_at is null and v.status <> 'cancelled'
   order by v.appointment_date desc, v.id
$function$;

create or replace function public.weigh_first_visits()
returns table(resident_id uuid, visit_at timestamp with time zone, clinic_name text)
language sql stable security definer set search_path to '' as $function$
  select v.resident_id, v.appointment_date, s.name
    from public.clinic_visits v
    left join public.suppliers s on s.id = v.clinic_id
   where public.has_permission('medical.weight', 'edit')
     and v.status <> 'cancelled'
     and v.archived_at is null
     and (v.appointment_date at time zone public.shelter_time_zone())::date
         between (now() at time zone public.shelter_time_zone())::date - 1 and (now() at time zone public.shelter_time_zone())::date;
$function$;

create or replace function public.trial_wipe_kept_tables()
returns text[] language sql immutable set search_path = '' as $$
  select array['audit_log', 'bill_accounts', 'bill_kinds', 'blood_test_types', 'calendar_sync_state', 'card_features', 'card_grants', 'card_includes', 'diet_ingredients', 'diet_types', 'diets', 'doctor_clinics', 'doctors', 'donation_channels', 'enclosures', 'facility_maps', 'features', 'fixed_outgoings', 'frequency', 'group_origins', 'immunization_types', 'item_unit_conversions', 'label_sources', 'map_room_placements', 'map_rooms', 'medication', 'merch_exchange_rates', 'permission_activities', 'premises', 'procedure_types', 'public_stat_switches', 'receipt_counters', 'retention_runs', 'role_cards', 'role_groups', 'role_permissions', 'roles', 'rounds', 'schema_migrations', 'shelter_calendar_credentials', 'shelter_drive_credentials', 'shelter_hosts', 'site_pages', 'status_alert_checks', 'translatable_fields', 'translatable_labels', 'translations', 'trial_sample_rows', 'units', 'user_roles', 'zones'];
$$;

notify pgrst, 'reload schema';
