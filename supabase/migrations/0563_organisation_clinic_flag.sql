-- consumer: none
-- The ADDITIVE step of backlog story #orgcl (t3): one organisation record, with the clinic flagged.
-- Design: docs/decisions/2026-12-12-one-organisation-clinic-flagged-design.md (sections 1-3, "Order of building" step 3).
--
-- NOTHING READS THIS YET. No existing column, row, policy or function changes, so today's app is unaffected. The switch
-- (mapping table, copy, repoint, clinic_flag keys, suppliers policies and column guard) is the next stream; the decision
-- file's "Specification for the switch" says exactly what it must do.
--
-- suppliers.is_clinic: false for every row until the switch copies the clinics in.
-- suppliers_id_shelter_clinic_key: the target of the switch's composite foreign keys (clinic_id, shelter_id, clinic_flag),
-- which is what stops an un-tick while a clinical record exists and a pointer at another shelter's organisation.
-- supplier_clinic_details: what a clinic has that a supplier does not. It carries no flag: these are not clinical records.
-- The `id` column is not part of the key (supplier_id is); record_audit() names a row by `id`, as 0523.
--
-- POLICIES resolve through has_permission(), the cards only: read = clinics.list or suppliers.directory (read), write =
-- either one (edit). No new card, no security definer function. Per-shelter: shelter_id defaults to current_shelter_id()
-- and gets the three restrictive policies, as 0523. labels is as clinics.labels; its sync trigger and translation
-- registry move at the switch.
-- Re-runnable. To undo: drop table supplier_clinic_details; drop index suppliers_id_shelter_clinic_key;
-- alter table suppliers drop column is_clinic.

alter table public.suppliers add column if not exists is_clinic boolean not null default false;
comment on column public.suppliers.is_clinic is
  'This organisation treats animals: visits are booked against it (0563). Nothing reads it until the clinics switch.';

create unique index if not exists suppliers_id_shelter_clinic_key on public.suppliers (id, shelter_id, is_clinic);

create table if not exists public.supplier_clinic_details (
  supplier_id uuid primary key,
  id uuid not null default gen_random_uuid() unique,
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  labels jsonb not null default '{}'::jsonb,
  name_th text,
  notes text,
  created_at timestamptz not null default now(),
  constraint supplier_clinic_details_supplier_fkey foreign key (supplier_id, shelter_id)
    references public.suppliers (id, shelter_id) on delete cascade
);

comment on table public.supplier_clinic_details is
  'The clinic-only fields of an organisation in suppliers (0563), at most one row per organisation.';
comment on column public.supplier_clinic_details.supplier_id is 'The organisation these details belong to.';
comment on column public.supplier_clinic_details.id is 'The row''s own id; the audit history names a row by it.';
comment on column public.supplier_clinic_details.shelter_id is 'The shelter this belongs to; it must be the organisation''s.';
comment on column public.supplier_clinic_details.labels is 'The clinic''s name in other languages, as clinics.labels.';
comment on column public.supplier_clinic_details.name_th is 'The clinic''s Thai name.';
comment on column public.supplier_clinic_details.notes is 'Notes for the clinic screens; separate from suppliers.notes, which billing and stock screens read.';
comment on column public.supplier_clinic_details.created_at is 'When the details were recorded.';

create index if not exists supplier_clinic_details_shelter_idx on public.supplier_clinic_details (shelter_id);

alter table public.supplier_clinic_details enable row level security;

drop policy if exists supplier_clinic_details_select_perm on public.supplier_clinic_details;
create policy supplier_clinic_details_select_perm on public.supplier_clinic_details for select to authenticated
  using ((select has_permission('clinics.list', 'read')) or (select has_permission('suppliers.directory', 'read')));

drop policy if exists supplier_clinic_details_insert_perm on public.supplier_clinic_details;
create policy supplier_clinic_details_insert_perm on public.supplier_clinic_details for insert to authenticated
  with check ((select has_permission('clinics.list')) or (select has_permission('suppliers.directory')));

drop policy if exists supplier_clinic_details_update_perm on public.supplier_clinic_details;
create policy supplier_clinic_details_update_perm on public.supplier_clinic_details for update to authenticated
  using ((select has_permission('clinics.list')) or (select has_permission('suppliers.directory')))
  with check ((select has_permission('clinics.list')) or (select has_permission('suppliers.directory')));

drop policy if exists supplier_clinic_details_delete_perm on public.supplier_clinic_details;
create policy supplier_clinic_details_delete_perm on public.supplier_clinic_details for delete to authenticated
  using ((select has_permission('clinics.list')) or (select has_permission('suppliers.directory')));

revoke all on public.supplier_clinic_details from anon, authenticated, service_role;
grant select, insert, update, delete on public.supplier_clinic_details to authenticated;
grant all on public.supplier_clinic_details to service_role;

drop trigger if exists audit_supplier_clinic_details on public.supplier_clinic_details;
create trigger audit_supplier_clinic_details
  after insert or update or delete on public.supplier_clinic_details
  for each row execute function record_audit();

do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.supplier_clinic_details', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.supplier_clinic_details as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.supplier_clinic_details;
    create policy definer_all on public.supplier_clinic_details for all to rls_definer using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
