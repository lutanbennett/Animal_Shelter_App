-- consumer: none
-- #bphfl t13. The names money is PAID TO, so a payment slip's payee can reach the shop a bill names. SCHEMA half; nothing in src/ reads it yet.
-- A slip's payee is the legal company ('CP AXTRA PUBLIC CO., LTD.'); a bill's supplier is the shop ('Makro - Mae Hia'). suppliers.name is the trading name
-- and stays so. One column on suppliers cannot hold this (one supplier is paid under several names; one company covers several shops; a gateway such as 2c2p
-- points at no supplier), so it is a small table:
--   * a row is EITHER a name that points at a supplier OR a name marked a processor ("read the note instead"), never both (check + trigger);
--   * one supplier may have many names, and one name may point at several suppliers (a company over several shops): that only narrows the candidates;
--   * source says whether a person TYPED the row or it was LEARNED from a confirmed slip, so a later re-run can never overwrite a person's own row
--     (docs/decisions/2026-12-14-document-first.md). Rows are never edited into the other source by learning: a learner inserts, it does not update.
-- POLICIES resolve through has_permission(): read = the screens that already name a supplier (same set as supplier_locations, 0510),
-- write = suppliers.directory, the card that governs suppliers. No new activity or card. Per-shelter as 0510 / 0392.
-- Re-runnable. To undo, in a new file: drop table public.supplier_payees.

create table if not exists public.supplier_payees (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  name text not null check (length(btrim(name)) > 0),
  supplier_id uuid references public.suppliers (id),
  is_processor boolean not null default false,
  source text not null default 'typed' check (source in ('typed', 'learned')),
  note text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint supplier_payees_supplier_or_processor check (is_processor = (supplier_id is null))
);
comment on table public.supplier_payees is
  'A name money is paid to (0573). Points at a supplier, or is a processor (is_processor, no supplier: read the slip''s note instead). source: typed by a person or learned from a confirmed slip.';
comment on column public.supplier_payees.source is 'typed = a person wrote it; learned = recorded when a person confirmed a slip against a bill. Learning inserts and never updates a row.';

-- the same name is held once per supplier, and once as a processor, per shelter (case and spaces folded)
create unique index if not exists supplier_payees_name_supplier_key
  on public.supplier_payees (shelter_id, lower(btrim(name)), supplier_id) where supplier_id is not null;
create unique index if not exists supplier_payees_name_processor_key
  on public.supplier_payees (shelter_id, lower(btrim(name))) where is_processor;
create index if not exists supplier_payees_supplier_idx on public.supplier_payees (supplier_id) where supplier_id is not null;
create index if not exists supplier_payees_shelter_idx on public.supplier_payees (shelter_id);

-- A name that is a processor must never also point at a supplier (a gateway recorded as a shop would make every payment through it read as that shop's).
create or replace function public.supplier_payees_not_both() returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from public.supplier_payees p
     where p.shelter_id = new.shelter_id and lower(btrim(p.name)) = lower(btrim(new.name)) and p.id <> new.id
       and p.is_processor is distinct from new.is_processor
  ) then
    raise exception 'payee_name_is_processor_and_supplier' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists supplier_payees_not_both on public.supplier_payees;
create trigger supplier_payees_not_both before insert or update on public.supplier_payees
  for each row execute function public.supplier_payees_not_both();

alter table public.supplier_payees enable row level security;

drop policy if exists supplier_payees_select_perm on public.supplier_payees;
create policy supplier_payees_select_perm on public.supplier_payees for select to authenticated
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
drop policy if exists supplier_payees_insert_perm on public.supplier_payees;
create policy supplier_payees_insert_perm on public.supplier_payees for insert to authenticated
  with check ((select has_permission('suppliers.directory')));
drop policy if exists supplier_payees_update_perm on public.supplier_payees;
create policy supplier_payees_update_perm on public.supplier_payees for update to authenticated
  using ((select has_permission('suppliers.directory')))
  with check ((select has_permission('suppliers.directory')));
drop policy if exists supplier_payees_delete_perm on public.supplier_payees;
create policy supplier_payees_delete_perm on public.supplier_payees for delete to authenticated
  using ((select has_permission('suppliers.directory')));

revoke all on public.supplier_payees from anon;
grant select, insert, update, delete on public.supplier_payees to authenticated;
grant all on public.supplier_payees to service_role;

drop trigger if exists audit_supplier_payees on public.supplier_payees;
create trigger audit_supplier_payees after insert or update or delete on public.supplier_payees
  for each row execute function record_audit();

do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.supplier_payees', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.supplier_payees as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.supplier_payees;
    create policy definer_all on public.supplier_payees for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
