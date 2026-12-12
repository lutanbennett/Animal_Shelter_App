-- consumer: none
-- SCHEMA half of backlog item #skind: a supplier declares which kinds of bill it issues, as many as it likes.
-- Decision file: docs/decisions/2026-12-12-supplier-kinds-schema.md. NOTHING READS THIS YET.
--
-- A join table, not an array column, so each kind is a real foreign key to bill_kinds.
-- NO ROW for a supplier means "not declared", which the app must read as "every kind". Nothing is back-filled.
--
-- SAME SHELTER is enforced by the two foreign keys carrying shelter_id: a plain foreign key check ignores row security,
-- so it would accept another shelter's supplier or kind id. That needs a unique (id, shelter_id) on each parent.
-- Both cascade: a declaration means nothing without its supplier or its kind.
--
-- POLICIES as 0510: read = the screens that already name a supplier, write = suppliers.directory. No new card, no
-- security definer function. No update policy or grant: a declaration is added or removed, never edited.
-- Re-runnable. To undo: drop table supplier_kinds, then the two *_id_shelter_key indexes.

create unique index if not exists suppliers_id_shelter_key on public.suppliers (id, shelter_id);
create unique index if not exists bill_kinds_id_shelter_key on public.bill_kinds (id, shelter_id);

create table if not exists public.supplier_kinds (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  supplier_id uuid not null,
  kind_id uuid not null,
  created_at timestamptz not null default now(),
  constraint supplier_kinds_once unique (supplier_id, kind_id),
  constraint supplier_kinds_supplier_fkey foreign key (supplier_id, shelter_id)
    references public.suppliers (id, shelter_id) on delete cascade,
  constraint supplier_kinds_kind_fkey foreign key (kind_id, shelter_id)
    references public.bill_kinds (id, shelter_id) on delete cascade
);

comment on table public.supplier_kinds is
  'Which kinds of bill a supplier issues (0523), one row per supplier and kind. A supplier with no rows has not said, and is treated as issuing every kind.';
comment on column public.supplier_kinds.id is 'The row''s own id; the audit history names a row by it.';
comment on column public.supplier_kinds.shelter_id is 'The shelter this belongs to. The supplier and the kind must be that same shelter''s.';
comment on column public.supplier_kinds.supplier_id is 'The supplier that issues this kind of bill.';
comment on column public.supplier_kinds.kind_id is 'The kind of bill the supplier issues.';
comment on column public.supplier_kinds.created_at is 'When this was declared.';

create index if not exists supplier_kinds_kind_idx on public.supplier_kinds (kind_id);
create index if not exists supplier_kinds_shelter_idx on public.supplier_kinds (shelter_id);

alter table public.supplier_kinds enable row level security;

drop policy if exists supplier_kinds_select_perm on public.supplier_kinds;
create policy supplier_kinds_select_perm on public.supplier_kinds for select to authenticated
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

drop policy if exists supplier_kinds_insert_perm on public.supplier_kinds;
create policy supplier_kinds_insert_perm on public.supplier_kinds for insert to authenticated
  with check ((select has_permission('suppliers.directory')));

drop policy if exists supplier_kinds_delete_perm on public.supplier_kinds;
create policy supplier_kinds_delete_perm on public.supplier_kinds for delete to authenticated
  using ((select has_permission('suppliers.directory')));

revoke all on public.supplier_kinds from anon, authenticated, service_role;
grant select, insert, delete on public.supplier_kinds to authenticated;
grant all on public.supplier_kinds to service_role;

drop trigger if exists audit_supplier_kinds on public.supplier_kinds;
create trigger audit_supplier_kinds
  after insert or update or delete on public.supplier_kinds
  for each row execute function record_audit();

do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.supplier_kinds', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.supplier_kinds as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.supplier_kinds;
    create policy definer_all on public.supplier_kinds for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
