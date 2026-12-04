-- consumer: none yet (same as 0479; the upload centre's app half reads and writes document_uploads)
-- Follow-up to 0479 in the same PR: CI's hard-coded-security and tenancy-migrations checks read policy TEXT, and 0479 (a) hid the card
-- test inside a helper function and (b) wrote the restrictive per-shelter policies by hand and gave the table no definer_all.
-- So: each policy now names has_permission() itself, one branch per type, with the activity that type's own action asks;
-- the helper is dropped so there is one statement of it, not two; the restrictive shelter policies are made the way 0392 made them
-- (a dynamic loop, here for this one table); and the table gets definer_all like every table since 0375. Grants nothing new.
-- Re-runnable. To undo: drop table public.document_uploads.

drop policy if exists document_uploads_select on public.document_uploads;
drop policy if exists document_uploads_insert on public.document_uploads;
drop policy if exists document_uploads_update on public.document_uploads;
drop function if exists public.upload_type_allowed(text, boolean);

create policy document_uploads_select on public.document_uploads for select to authenticated using (
  (select case chosen_type
    when 'general_bill'        then has_permission('bills.general')
    when 'utility_bill'        then has_permission('bills.utilities')
    when 'maintenance_bill'    then has_permission('maintenance.bills')
    when 'stock_receipt'       then has_permission('stock.delivery')
    when 'blood_work'          then has_permission('medical.blood_tests')
    when 'clinic_visit_report' then has_permission('medical.visits', 'read')
    when 'resident_photo'      then has_permission('photos.resident_add')
    when 'shelter_photo'       then has_permission('photos.shelter_add')
    else false end));

create policy document_uploads_insert on public.document_uploads for insert to authenticated with check (
  uploaded_by = auth.uid() and
  (select case chosen_type
    when 'general_bill'        then has_permission('bills.general')
    when 'utility_bill'        then has_permission('bills.utilities')
    when 'maintenance_bill'    then has_permission('maintenance.bills')
    when 'stock_receipt'       then has_permission('stock.delivery')
    when 'blood_work'          then has_permission('medical.blood_tests')
    when 'clinic_visit_report' then has_permission('medical.visits', 'edit')
    when 'resident_photo'      then has_permission('photos.resident_add')
    when 'shelter_photo'       then has_permission('photos.shelter_add')
    else false end));

create policy document_uploads_update on public.document_uploads for update to authenticated
  using (
  (select case chosen_type
    when 'general_bill'        then has_permission('bills.general')
    when 'utility_bill'        then has_permission('bills.utilities')
    when 'maintenance_bill'    then has_permission('maintenance.bills')
    when 'stock_receipt'       then has_permission('stock.delivery')
    when 'blood_work'          then has_permission('medical.blood_tests')
    when 'clinic_visit_report' then has_permission('medical.visits', 'edit')
    when 'resident_photo'      then has_permission('photos.resident_add')
    when 'shelter_photo'       then has_permission('photos.shelter_add')
    else false end))
  with check (
  (select case chosen_type
    when 'general_bill'        then has_permission('bills.general')
    when 'utility_bill'        then has_permission('bills.utilities')
    when 'maintenance_bill'    then has_permission('maintenance.bills')
    when 'stock_receipt'       then has_permission('stock.delivery')
    when 'blood_work'          then has_permission('medical.blood_tests')
    when 'clinic_visit_report' then has_permission('medical.visits', 'edit')
    when 'resident_photo'      then has_permission('photos.resident_add')
    when 'shelter_photo'       then has_permission('photos.shelter_add')
    else false end));

-- The per-shelter restrictive policies, as 0392 wrote them, for this table only.
do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.document_uploads', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.document_uploads as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.document_uploads;
    create policy definer_all on public.document_uploads for all to rls_definer using (true) with check (true);
  end if;
end $$;
