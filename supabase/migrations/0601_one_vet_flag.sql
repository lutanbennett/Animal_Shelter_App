-- consumer: src/app/clinic-visits/new/page.tsx, src/app/clinics/page.tsx, src/app/management/clinics/actions.ts, src/app/management/suppliers/SuppliersTable.tsx, src/lib/clinics/organisations.ts, scripts/load-bills.mjs
-- #vetfl. A supplier had two flags meaning "this is a vet": is_vet (ticked in the UI) and is_clinic (no screen, but visits, the
-- clinics pages and the bills loader keyed on it). Lutan, 2026-12-22: "there is no difference between a vet and a clinic".
-- is_vet survives. Every supplier that had either keeps the flag (the union), the three composite foreign keys that pinned a
-- visit/doctor/bulk appointment to a clinic supplier move onto is_vet, the policies, trigger, guard and remove_clinic read is_vet,
-- and is_clinic and its unique index are dropped. Re-runnable: once is_clinic is gone the data steps are skipped.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'suppliers' and column_name = 'is_clinic') then
    execute 'update public.suppliers set is_vet = true where is_clinic and not is_vet';
  end if;
end $$;

create unique index if not exists suppliers_id_shelter_vet_key on public.suppliers (id, shelter_id, is_vet);

alter table public.clinic_visits drop constraint if exists clinic_visits_clinic_fk;
alter table public.clinic_visits add constraint clinic_visits_clinic_fk
  foreign key (clinic_id, shelter_id, clinic_flag) references public.suppliers (id, shelter_id, is_vet);
alter table public.bulk_appointments drop constraint if exists bulk_appointments_clinic_fk;
alter table public.bulk_appointments add constraint bulk_appointments_clinic_fk
  foreign key (clinic_id, shelter_id, clinic_flag) references public.suppliers (id, shelter_id, is_vet);
alter table public.doctor_clinics drop constraint if exists doctor_clinics_clinic_fk;
alter table public.doctor_clinics add constraint doctor_clinics_clinic_fk
  foreign key (clinic_id, shelter_id, clinic_flag) references public.suppliers (id, shelter_id, is_vet) on delete cascade;

-- Policies: same shape, is_vet in place of is_clinic.
alter policy suppliers_insert_perm on public.suppliers with check (
  (select public.has_permission('suppliers.directory')) or (is_vet and (select public.has_permission('clinics.list'))));
alter policy suppliers_update_perm on public.suppliers
  using ((select public.has_permission('suppliers.directory')) or (is_vet and (select public.has_permission('clinics.list'))))
  with check ((select public.has_permission('suppliers.directory')) or (is_vet and (select public.has_permission('clinics.list'))));
alter policy suppliers_select_perm on public.suppliers using (
  (select public.has_permission('suppliers.directory', 'read')) or (select public.has_permission('stock.delivery'))
  or (select public.has_permission('stock.purchasing')) or (select public.has_permission('bills.all'))
  or (select public.has_permission('friends.manage')) or (select public.has_permission('friends.view'))
  or (select public.has_permission('merch.manage', 'read'))
  or (is_vet and (select public.has_permission('clinics.list', 'read'))));

create or replace function public.suppliers_clinic_column_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.is_vet is distinct from old.is_vet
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

create or replace function public.suppliers_clinic_details_follow() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.is_vet then
    insert into public.supplier_clinic_details (supplier_id, shelter_id) values (new.id, new.shelter_id)
    on conflict (supplier_id) do nothing;
  end if;
  if tg_op = 'UPDATE' and new.name is distinct from old.name then
    update public.supplier_clinic_details set name = new.name where supplier_id = new.id;
  end if;
  return null;
end $$;
drop trigger if exists suppliers_clinic_details_follow on public.suppliers;
create trigger suppliers_clinic_details_follow after insert or update of name, is_vet on public.suppliers
  for each row execute function public.suppliers_clinic_details_follow();

-- Every vet has a clinic-details row, as every clinic did.
insert into public.supplier_clinic_details (supplier_id, shelter_id)
  select s.id, s.shelter_id from public.suppliers s where s.is_vet on conflict (supplier_id) do nothing;

create or replace function public.remove_clinic(p_id uuid) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_count int;
begin
  if not coalesce((select public.has_permission('clinics.list')), false) then
    raise exception 'clinics.remove_not_allowed' using errcode = 'insufficient_privilege';
  end if;
  perform set_config('app.clinic_remove', 'on', true);
  update public.suppliers set is_vet = false
   where id = p_id and is_vet and shelter_id = public.current_shelter_id();
  get diagnostics v_count = row_count;
  perform set_config('app.clinic_remove', '', true);
  if v_count = 0 then
    raise exception 'clinics.not_found' using errcode = 'no_data_found';
  end if;
end $$;

drop index if exists public.suppliers_id_shelter_clinic_key;
alter table public.suppliers drop column if exists is_clinic;
comment on column public.suppliers.is_vet is 'A vet or clinic: visits are booked here and medicine bought here carries VAT. The one flag (0601 merged is_clinic into it).';
notify pgrst, 'reload schema';
