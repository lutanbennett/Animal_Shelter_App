-- consumer: src/app/enclosures/playing-cards/page.tsx
-- #phorg: the Playing cards page crashed on production (2026-12-29, Lutan). It lists the animals' photos, and Postgres runs a table's
-- row policies BEFORE it looks at owner_type, so every bill file (1,491 of 1,924 rows) was asked about, one call a row: 13 s against an 8 s limit.
-- Two parts, both his yes the same day. docs/decisions/2026-12-29-attachment-list-speed.md
--   1. playing_card_photos(): his shape. The permission is asked once, then animals first, then only what a sheet may print.
--   2. attachments' two read policies ask each permission once a query instead of once a row. The same rows are visible to the same logins.
-- No card added, no role named. Re-runnable.

-- 1. Security definer so the owner_type index is usable (a policy's test may not be overtaken by one that is not leakproof). It gives a
-- login nothing the policy did not: facility.signage_print opens the page, resident.record opens a non-medical animal photo.
create or replace function public.playing_card_photos()
  returns table (owner_id uuid, drive_file_id text, sub_folder text, media_kind text, file_name text, approval text)
  language sql stable security definer set search_path = public
as $$
  select a.owner_id, a.drive_file_id, a.sub_folder, a.media_kind, a.file_name, a.approval
    from attachments a
    join private.resident_current_state s on s.resident_id = a.owner_id and s.current_status = 'Resident'
   where (select has_permission('facility.signage_print', 'read'))
     and (select has_permission('resident.record', 'read'))
     and a.shelter_id = (select current_shelter_id())
     and a.owner_type = 'resident'
     and a.approval = 'public_ok'
     and coalesce(a.media_kind, 'photo') = 'photo'
     and lower(btrim(coalesce(a.sub_folder, ''), E' \t\r\n\f\u000b')) <> 'medical'
     -- A file also filed as medical is out, whatever its other row says.
     and not exists (select 1 from attachments m where m.drive_file_id = a.drive_file_id and m.owner_type = 'resident'
                      and m.owner_id = a.owner_id and lower(btrim(coalesce(m.sub_folder, ''), E' \t\r\n\f\u000b')) = 'medical')
   order by a.uploaded_at desc, a.id;
$$;

-- The bills a login may open because they name a clinic visit it may open: bill_names_openable_visit() (0540) for all of them at once.
create or replace function public.openable_visit_bill_ids()
  returns setof uuid
  language sql stable security definer set search_path = public
as $$
  select distinct b.id
    from bills b
    join bill_lines bl on bl.bill_id = b.id
    join clinic_visits v on v.id = bl.clinic_visit_id and v.shelter_id = b.shelter_id
   where (select has_permission('medical.visits', 'read'))
     and b.voided_at is null and b.shelter_id = (select current_shelter_id());
$$;

revoke all on function public.playing_card_photos() from public, anon;
grant execute on function public.playing_card_photos() to authenticated, service_role;
revoke all on function public.openable_visit_bill_ids() from public, anon;
grant execute on function public.openable_visit_bill_ids() to authenticated, service_role;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.playing_card_photos() owner to rls_definer;
    alter function public.openable_visit_bill_ids() owner to rls_definer;
  end if;
end $$;

-- 2. 0609's text. A (select ...) that names no column of the row is worked out once a query; one that does is worked out for every row.
drop policy if exists attachments_select_perm on public.attachments;
create policy attachments_select_perm on public.attachments for select to authenticated
  using (
    case owner_type::text
      when 'bill_inbox' then (select has_permission('bills.all') or has_permission('bills.record')) and public.may_see_bill_card(owner_id)
      when 'resident' then case when lower(btrim(coalesce(sub_folder, ''), E' \t\r\n\f\u000b')) = 'medical'
             then (select has_permission('photos.resident_medical', 'read')) else (select has_permission('resident.record', 'read')) end
      when 'blood_test' then (select has_permission('medical.blood_tests', 'read'))
      when 'procedure' then (select has_permission('medical.procedures', 'read'))
      when 'maintenance' then (select has_permission('maintenance.photos'))
      when 'project' then (select (has_permission('projects.photos') or has_permission('photos.approve')))
      when 'event' then (select (has_permission('events.run') or has_permission('photos.approve')))
      when 'group_origin' then (select has_permission('reference.origins', 'read'))
      when 'clinic_visit' then (select bill_owner_can('clinic_visit', false))
      when 'bill' then (select bill_owner_can('bill', false)) or (purpose = 'bill' and owner_id in (select public.openable_visit_bill_ids()))
      else (select bill_owner_can(owner_type, false))
    end
  );

-- 0652's text. Every arm of vet_may_see_attachment() needs one of the caller's own patients and one of these four kinds, so a login with
-- no patients (Admin, usually) and a file of any other kind are answered without calling it.
drop policy if exists attachments_select_vet on public.attachments;
create policy attachments_select_vet on public.attachments for select to authenticated
  using (
    (select has_permission('vet.patients', 'read'))
    and (select exists (select 1 from public.vet_patient_ids()))
    and owner_type::text in ('resident', 'clinic_visit', 'procedure', 'blood_test')
    and vet_may_see_attachment(owner_type::text, owner_id, sub_folder, purpose, drive_file_id)
  );

notify pgrst, 'reload schema';
