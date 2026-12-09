-- consumer: none
-- SCHEMA half of backlog item #slocn: a supplier can hold several branches (locations), and a bill account can point at one.
-- Decision file and the specification for the app half: docs/decisions/2026-12-09-supplier-locations-schema.md.
--
-- NOTHING READS THIS YET (src/ is the app half's). Additive: no existing column, row or policy changes.
--
-- supplier_locations: one row per branch of a supplier. branch_code is the natural key (Thai receipts print it: 00048, 00676, "สาขา 2"),
-- unique per supplier when present, so two Makros that are both "Chiang Mai" stay apart. name is the label a person picks from.
-- A location carries its OWN address, map_url and phone, all nullable; null means "use the supplier's" (inherit at read time, never copied,
-- so a supplier's change reaches every branch that has not overridden it).
-- Archived, never deleted (as suppliers): no delete policy.
--
-- bill_accounts.supplier_location_id: NULLABLE foreign key ALONGSIDE the existing text. bill_accounts.supplier stays NOT NULL and is not touched:
-- it is the only record of where older bills came from until each is matched. The app half fills the id as accounts are matched.
-- A bill's SUPPLIER BRANCH (this) is a different idea from bill_accounts.premises_id, the shelter's OWN property; both stay.
--
-- POLICIES resolve through has_permission(): read = the screens that already name a supplier (same set as suppliers_select_perm, 0338),
-- write = suppliers.directory, the card 0338 made. No new activity, no new card, no security definer function. Per-shelter: shelter_id
-- defaults to current_shelter_id() (0390) and gets 0392's three restrictive policies, written here as 0482 did.
-- Re-runnable. To undo: drop column bill_accounts.supplier_location_id, then drop table supplier_locations.

create table if not exists public.supplier_locations (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  supplier_id uuid not null references public.suppliers (id),
  name text not null check (length(btrim(name)) > 0),
  branch_code text check (branch_code is null or length(btrim(branch_code)) > 0),
  address text,
  map_url text,
  phone text,
  notes text,
  archived_at timestamptz,
  archived_by uuid references auth.users (id) on delete set null,
  archive_reason text,
  created_at timestamptz not null default now(),
  constraint supplier_locations_map_url_form check (map_url ~* '^https?://[^[:space:]]+$')
);

comment on table public.supplier_locations is
  'A branch of a supplier (0510). address, map_url and phone are null to inherit the supplier''s. branch_code is the number printed on the receipt.';

create unique index if not exists supplier_locations_branch_key
  on public.supplier_locations (supplier_id, lower(btrim(branch_code))) where branch_code is not null;
create index if not exists supplier_locations_supplier_idx on public.supplier_locations (supplier_id);
create index if not exists supplier_locations_shelter_idx on public.supplier_locations (shelter_id);

alter table public.supplier_locations enable row level security;

drop policy if exists supplier_locations_select_perm on public.supplier_locations;
create policy supplier_locations_select_perm on public.supplier_locations for select to authenticated
  using (
    (select has_permission('suppliers.directory', 'read'))
    or (select has_permission('stock.delivery'))
    or (select has_permission('stock.purchasing'))
    or (select has_permission('bills.general'))
    or (select has_permission('bills.utilities'))
    or (select has_permission('maintenance.bills'))
    or (select has_permission('bills.sites'))
    or (select has_permission('friends.manage'))
    or (select has_permission('friends.view'))
  );

drop policy if exists supplier_locations_insert_perm on public.supplier_locations;
create policy supplier_locations_insert_perm on public.supplier_locations for insert to authenticated
  with check ((select has_permission('suppliers.directory')));

drop policy if exists supplier_locations_update_perm on public.supplier_locations;
create policy supplier_locations_update_perm on public.supplier_locations for update to authenticated
  using ((select has_permission('suppliers.directory')))
  with check ((select has_permission('suppliers.directory')));

revoke all on public.supplier_locations from anon;
grant select, insert, update, delete on public.supplier_locations to authenticated;
grant all on public.supplier_locations to service_role;

drop trigger if exists audit_supplier_locations on public.supplier_locations;
create trigger audit_supplier_locations
  after insert or update or delete on public.supplier_locations
  for each row execute function record_audit();

do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.supplier_locations', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.supplier_locations as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.supplier_locations;
    create policy definer_all on public.supplier_locations for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- A bill account may name the branch it buys from. The text column stays, untouched.
alter table public.bill_accounts
  add column if not exists supplier_location_id uuid references public.supplier_locations (id);
create index if not exists bill_accounts_supplier_location_idx on public.bill_accounts (supplier_location_id);
comment on column public.bill_accounts.supplier_location_id is
  'The supplier branch this account buys from (0510). Null until matched; bill_accounts.supplier (text) is kept as the original record.';

notify pgrst, 'reload schema';
