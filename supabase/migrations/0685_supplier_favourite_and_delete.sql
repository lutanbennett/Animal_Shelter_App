-- consumer: none
-- #spfav t1. A shelter-wide favourite mark on a supplier, and deleting a supplier that nothing real uses.
-- Screens are spfav-picker's; specification: docs/decisions/2027-01-01-supplier-favourite-and-delete.md.
--
-- Both need suppliers.directory at edit (the Suppliers card) or Admin, which has_permission() answers. suppliers_update_perm also
-- lets clinics.list (the Contacts card) edit vet suppliers, so the favourite has its own trigger: a trigger guards every write path
-- (screen, RPC, direct API call) and lets the app use a plain update.
-- Delete: a policy says who; a trigger says when. The trigger is needed because several foreign keys are ON DELETE SET NULL (deliveries,
-- receipts, waiting inbox cards), so the keys alone would silently detach real records.
-- The favourite orders lists only. It is in no select policy and never decides who sees a supplier or saves a bill.
-- Re-runnable. To undo, in a new file: drop the two triggers, three functions and the policy, and the column.

alter table public.suppliers add column if not exists is_favourite boolean not null default false;
comment on column public.suppliers.is_favourite is 'Shelter-wide favourite (0685): listed first in pickers. Ordering only, never access. Set by suppliers.directory or Admin.';

create or replace function public.suppliers_favourite_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (case when tg_op = 'INSERT' then new.is_favourite else new.is_favourite is distinct from old.is_favourite end)
     and not public.is_trusted_caller()
     and not coalesce(public.has_permission('suppliers.directory'), false) then
    raise exception 'suppliers.favourite_not_allowed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
drop trigger if exists suppliers_favourite_guard on public.suppliers;
create trigger suppliers_favourite_guard before insert or update on public.suppliers
  for each row execute function public.suppliers_favourite_guard();

-- What real records use a supplier: one row per kind that has any. Security definer because a Suppliers card holder need not be able to
-- read bills or visits, and a count they cannot see must still block. It returns counts only, for the caller's own shelter.
create or replace function public.supplier_delete_blockers(p_id uuid) returns table (kind text, n bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_trusted_caller() and not coalesce(public.has_permission('suppliers.directory'), false) then
    raise exception 'suppliers.delete_not_allowed' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.suppliers s where s.id = p_id and (public.is_trusted_caller() or s.shelter_id = public.current_shelter_id())) then
    return;
  end if;
  return query
  select x.kind, x.n from (
    select 'bills'::text as kind, count(*) as n from public.bills b where b.supplier_id = p_id
    union all select 'bill_accounts', count(*) from public.bill_accounts a
      join public.supplier_locations l on l.id = a.supplier_location_id where l.supplier_id = p_id
    union all select 'inbox_waiting', count(*) from public.bills_inbox i where i.supplier_id = p_id and i.bill_id is null and i.rejected_at is null
    union all select 'held_files_waiting', count(*) from public.held_files h where h.supplier_id = p_id and h.filed_at is null
    union all select 'deliveries', count(*) from public.stock_deliveries d where d.supplier_id = p_id
    union all select 'stock_receipts', count(*) from public.stock_receipts r where r.supplier_id = p_id
    union all select 'clinic_visits', count(*) from public.clinic_visits v where v.clinic_id = p_id
    union all select 'bulk_appointments', count(*) from public.bulk_appointments k where k.clinic_id = p_id
    union all select 'shop_products', count(*) from public.merch_products p where p.supplier_id = p_id
    union all select 'shop_order_parts', count(*) from public.merch_order_parts o where o.supplier_id = p_id
    union all select 'supplier_emails', count(*) from public.merch_supplier_emails e where e.supplier_id = p_id
    union all select 'shelter_friend', count(*) from public.shelter_friends f where f.supplier_id = p_id
  ) x where x.n > 0;
end $$;
revoke all on function public.supplier_delete_blockers(uuid) from public, anon;
grant execute on function public.supplier_delete_blockers(uuid) to authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.supplier_delete_blockers(uuid) owner to rls_definer;
  end if;
end $$;

create or replace function public.suppliers_delete_guard() returns trigger
language plpgsql set search_path = '' as $$
declare v_used text;
begin
  select string_agg(b.kind || '=' || b.n, ',' order by b.kind) into v_used from public.supplier_delete_blockers(old.id) b;
  if v_used is not null then
    raise exception 'suppliers.delete_blocked' using errcode = 'foreign_key_violation', detail = v_used;
  end if;
  return old;
end $$;
drop trigger if exists suppliers_delete_guard on public.suppliers;
create trigger suppliers_delete_guard before delete on public.suppliers
  for each row execute function public.suppliers_delete_guard();

-- The supplier's own details go with it. Types, vet details, doctor links already cascade; branches and remembered payee names did not.
alter table public.supplier_locations drop constraint if exists supplier_locations_supplier_id_fkey;
alter table public.supplier_locations add constraint supplier_locations_supplier_id_fkey
  foreign key (supplier_id) references public.suppliers (id) on delete cascade;
alter table public.supplier_payees drop constraint if exists supplier_payees_supplier_id_fkey;
alter table public.supplier_payees add constraint supplier_payees_supplier_id_fkey
  foreign key (supplier_id) references public.suppliers (id) on delete cascade;

drop policy if exists suppliers_delete_perm on public.suppliers;
create policy suppliers_delete_perm on public.suppliers for delete to authenticated
  using ((select public.has_permission('suppliers.directory')));

notify pgrst, 'reload schema';
