-- consumer: src/lib/holding/drain-held.ts, src/lib/holding/email-holding.ts, src/lib/holding/app-holding.ts
--
-- #emhld t17. A held file may now complete a blood test, a procedure, a maintenance job or a resident photo, beside a clinic visit (0572).
-- Held owner type -> attachments.owner_type: blood_test -> blood_test, procedure -> procedure, maintenance_job -> maintenance, resident_photo -> resident.
-- (0577's record_file_is_held() matches the held type to the record's own type, so only blood_test meets it; the other three are not in its view.)
-- Facts a resident photo / job photo carries that the row did not: record_folder (the Photos category, 'Medical' included), record_phase (a job's
-- before/after), record_profile (the uploader asked for it to be the profile photo; honoured at drain only if the resident still has none).
-- record_files_waiting(): each type asks what that record's own attachments_select_perm arm asks (0540): medical.blood_tests / medical.procedures /
-- maintenance.photos at read; a resident photo asks photos.resident_medical for the Medical folder and resident.record otherwise.
-- 0577's record_file_is_held() also admits medical.blood_tests, so a blood test the caller may read is not shown as awaiting when its file is held.
-- Re-runnable. TO UNDO, in a new file: restore 0572's check and 0577's function body, drop the three columns.

alter table public.held_files add column if not exists record_folder text;
alter table public.held_files add column if not exists record_phase text;
alter table public.held_files add column if not exists record_profile boolean not null default false;

alter table public.held_files drop constraint if exists held_files_record_owner_known;
alter table public.held_files add constraint held_files_record_owner_known check (
  record_owner_type is null or record_owner_type in ('clinic_visit', 'blood_test', 'procedure', 'maintenance_job', 'resident_photo'));
alter table public.held_files drop constraint if exists held_files_record_extras;
alter table public.held_files add constraint held_files_record_extras check (
  (record_folder is null or (record_owner_type = 'resident_photo' and length(record_folder) <= 40))
  and (record_phase is null or (record_owner_type = 'maintenance_job' and record_phase in ('before', 'after')))
  and (not record_profile or record_owner_type = 'resident_photo')
  and (record_owner_type is distinct from 'resident_photo' or (record_folder is not null and record_date is not null))
);

create or replace function public.record_files_waiting(p_owner_type text, p_owner_id uuid)
  returns int language sql stable security definer set search_path = public
as $$
  select case
    when p_owner_type = 'clinic_visit' and coalesce((select has_permission('medical.visits', 'read')), false)
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'blood_test' and coalesce((select has_permission('medical.blood_tests', 'read')), false)
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'procedure' and coalesce((select has_permission('medical.procedures', 'read')), false)
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'maintenance_job' and coalesce((select has_permission('maintenance.photos')), false)
      then (select count(*)::int from held_files f where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null)
    when p_owner_type = 'resident_photo'
      then (select count(*)::int from held_files f
             where f.shelter_id = current_shelter_id() and f.record_owner_type = p_owner_type and f.record_owner_id = p_owner_id and f.filed_at is null
               and case when lower(btrim(coalesce(f.record_folder, ''))) = 'medical'
                        then coalesce((select has_permission('photos.resident_medical', 'read')), false)
                        else coalesce((select has_permission('resident.record', 'read')), false) end)
    else 0 end;
$$;
revoke all on function public.record_files_waiting(text, uuid) from public, anon;
grant execute on function public.record_files_waiting(text, uuid) to authenticated, service_role;

create or replace function public.record_file_is_held(p_owner_type text, p_owner_id uuid, p_maintenance_id uuid)
  returns boolean language sql stable security definer set search_path = public
as $$
  select (has_permission('bills.all', 'read') or has_permission('medical.visits', 'read') or has_permission('medical.blood_tests', 'read'))
     and exists (select 1 from held_files h
                  where h.filed_at is null and h.shelter_id = current_shelter_id()
                    and ((p_owner_type is not null and h.record_owner_type = p_owner_type and h.record_owner_id = p_owner_id)
                      or (p_maintenance_id is not null and h.maintenance_id = p_maintenance_id)));
$$;
revoke all on function public.record_file_is_held(text, uuid, uuid) from public, anon;
grant execute on function public.record_file_is_held(text, uuid, uuid) to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.record_files_waiting(text, uuid) owner to rls_definer;
    alter function public.record_file_is_held(text, uuid, uuid) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
