-- consumer: src/app/vet/page.tsx, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts
--
-- THE VISITING VET CARD (#vtmod t4; docs/decisions/2026-12-27-vet-module-design.md, docs/decisions/2026-12-28-visiting-vet-card.md).
--
-- One activity, vet.patients (Read), on one card, visiting_vet. The card gives the ability; the doctor link only picks the animals:
-- "my patients" are those with a booked (scheduled) or completed, unarchived visit at a clinic this login's doctor works at NOW
-- (doctor_clinics.active) in the shelter being served, and who are not deceased. Adopted animals still count.
--
-- No existing policy changes. The residents table and the medical tables get NO new policy, because RLS cannot hide columns (money,
-- where the animal is kept, bio, clinic contacts): a vet reads them only through vet_patients() and vet_patient_history(), which return
-- the permitted columns and nothing else. The one new table policy is a permissive SELECT on attachments, so the file routes can
-- open a patient's medical photos, reports and profile photo. Every function is definer, so each one filters on the shelter itself.
--
-- Given to no role; Admin gets nothing here (Admin is outside the card system). Re-runnable.

select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
insert into permission_activities (key, kind, area, sort)
values ('vet.patients', 'readonly', 'medical', 113)
on conflict (key) do update set kind = excluded.kind, area = excluded.area;

insert into card_grants (card, activity, level)
values ('visiting_vet', 'vet.patients', 1)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'visiting_vet', f.id from features f where f.key = 'medical_information'
on conflict (card) do update set feature_id = excluded.feature_id;
select set_config('request.headers', '', true);

create or replace function public.vet_patient_ids()
  returns setof uuid
  language sql stable security definer set search_path = public
as $$
  select distinct cv.resident_id
    from clinic_visits cv
    join doctors d on d.shelter_id = cv.shelter_id and d.user_id = auth.uid()
    join doctor_clinics dc on dc.doctor_id = d.id and dc.clinic_id = cv.clinic_id and dc.active and dc.shelter_id = cv.shelter_id
   where has_permission('vet.patients', 'read')
     and cv.shelter_id = current_shelter_id()
     and cv.archived_at is null
     and cv.status in ('scheduled', 'completed')
     and not exists (select 1 from private.resident_current_state s where s.resident_id = cv.resident_id and s.is_deceased);
$$;

create or replace function public.vet_patients()
  returns table (
    id uuid, resident_code text, name text, thai_name text, other_names text, species text, breed text, sex text,
    estimated_age_years numeric, age_estimated_on date, size text, colour text, microchip_number text, is_desexed boolean,
    profile_photo_drive_file_id text, temperament_notes text, behaviour_notes text,
    good_with_dogs text, good_with_cats text, good_with_children text, energy_level text, clinics jsonb
  )
  language sql stable security definer set search_path = public
as $$
  select r.id, r.resident_code, r.name, r.thai_name, r.other_names, r.species, r.breed, r.sex,
         r.estimated_age_years, r.age_estimated_on, r.size::text, r.colour, r.microchip_number, r.is_desexed,
         r.profile_photo_drive_file_id, r.temperament_notes, r.behaviour_notes,
         r.good_with_dogs::text, r.good_with_cats::text, r.good_with_children::text, r.energy_level::text,
         -- Only clinics where this vet works; the clinic's name and nothing else about the supplier.
         (select coalesce(jsonb_agg(distinct jsonb_build_object('id', s.id, 'name', s.name)), '[]'::jsonb)
            from clinic_visits cv
            join doctors d on d.shelter_id = cv.shelter_id and d.user_id = auth.uid()
            join doctor_clinics dc on dc.doctor_id = d.id and dc.clinic_id = cv.clinic_id and dc.active
            join suppliers s on s.id = cv.clinic_id
           where cv.resident_id = r.id and cv.archived_at is null and cv.status in ('scheduled', 'completed'))
    from residents r
   where has_permission('vet.patients', 'read')
     and r.shelter_id = current_shelter_id()
     and r.id in (select vet_patient_ids());
$$;

-- The whole medical history of one patient, other clinics' entries included. Null when the animal is not this vet's patient.
-- No costs, stock, bills, supplier details or contacts are selected anywhere below.
create or replace function public.vet_patient_history(p_resident uuid)
  returns jsonb
  language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'visits', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'date', v.appointment_date, 'status', v.status, 'reason', v.reason,
                 'notes', v.notes, 'doctor', v.doctor_name, 'clinic', s.name) order by v.appointment_date desc), '[]'::jsonb)
                 from clinic_visits v left join suppliers s on s.id = v.clinic_id
                where v.resident_id = p_resident and v.shelter_id = current_shelter_id() and v.archived_at is null and v.status <> 'cancelled'),
    'procedures', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'date', p.date, 'type', t.name, 'type_labels', t.labels, 'notes', p.notes) order by p.date desc), '[]'::jsonb)
                 from procedures p left join procedure_types t on t.id = p.procedure_type_id
                where p.resident_id = p_resident and p.shelter_id = current_shelter_id()),
    'blood_tests', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'date', b.date, 'type', t.name, 'type_labels', t.labels, 'results', b.results) order by b.date desc), '[]'::jsonb)
                 from blood_tests b left join blood_test_types t on t.id = b.blood_test_type_id
                where b.resident_id = p_resident and b.shelter_id = current_shelter_id()),
    'prescriptions', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'medication', m.name, 'medication_labels', m.labels, 'dose', p.dose_quantity, 'unit', m.dose_unit,
                 'frequency_every', p.schedule_every, 'frequency_unit', p.schedule_unit, 'weekdays', p.schedule_weekdays,
                 'month_days', p.schedule_month_days, 'start', p.start_date, 'end', p.end_date, 'notes', p.notes) order by p.start_date desc), '[]'::jsonb)
                 from prescriptions p left join medication m on m.id = p.medication_id
                where p.resident_id = p_resident and p.shelter_id = current_shelter_id() and p.archived_at is null),
    'vaccinations', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'date', i.date_administered, 'type', t.name, 'type_labels', t.labels, 'batch', i.batch_number,
                 'by', i.administered_by, 'notes', i.notes) order by i.date_administered desc), '[]'::jsonb)
                 from immunization_records i left join immunization_types t on t.id = i.immunization_type_id
                where i.resident_id = p_resident and i.shelter_id = current_shelter_id() and i.archived_at is null),
    'weights', (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'date', w.date, 'kg', w.weight_kg, 'notes', w.notes) order by w.date desc), '[]'::jsonb)
                 from weight w where w.resident_id = p_resident and w.shelter_id = current_shelter_id() and w.archived_at is null),
    'diets', (select coalesce(jsonb_agg(jsonb_build_object('id', rd.id, 'diet', d.name, 'diet_labels', d.labels, 'start', rd.start_date, 'end', rd.end_date,
                 'meals_per_day', rd.meals_per_day, 'notes', rd.notes) order by rd.start_date desc), '[]'::jsonb)
                 from resident_diets rd left join diets d on d.id = rd.diet_id
                where rd.resident_id = p_resident and rd.shelter_id = current_shelter_id()),
    'files', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'drive_file_id', a.drive_file_id, 'file_name', a.file_name,
                 'kind', a.owner_type, 'owner_id', a.owner_id, 'uploaded_at', a.uploaded_at, 'date_taken', a.date_taken,
                 'media_kind', a.media_kind) order by a.uploaded_at desc), '[]'::jsonb)
                 from attachments a
                where a.shelter_id = current_shelter_id() and (
                      (a.owner_type = 'resident' and a.owner_id = p_resident and lower(btrim(coalesce(a.sub_folder, ''), E' \t\r\n\f\u000b')) = 'medical')
                   or (a.owner_type = 'clinic_visit' and a.purpose = 'report'
                       and a.owner_id in (select id from clinic_visits where resident_id = p_resident and archived_at is null and status <> 'cancelled'))
                   or (a.owner_type = 'procedure' and a.owner_id in (select id from procedures where resident_id = p_resident))
                   or (a.owner_type = 'blood_test' and a.owner_id in (select id from blood_tests where resident_id = p_resident))))
  )
   where has_permission('vet.patients', 'read') and p_resident in (select vet_patient_ids());
$$;

-- One attachment row: the same set the history lists, plus the patient's profile photo (a basic detail).
create or replace function public.vet_may_see_attachment(p_owner_type text, p_owner_id uuid, p_sub_folder text, p_purpose text, p_drive_file_id text)
  returns boolean
  language sql stable security definer set search_path = public
as $$
  select has_permission('vet.patients', 'read') and case p_owner_type
    when 'resident' then p_owner_id in (select vet_patient_ids()) and (
         lower(btrim(coalesce(p_sub_folder, ''), E' \t\r\n\f\u000b')) = 'medical'
      or exists (select 1 from residents r where r.id = p_owner_id and r.profile_photo_drive_file_id = p_drive_file_id))
    when 'clinic_visit' then p_purpose = 'report' and exists (select 1 from clinic_visits v
      where v.id = p_owner_id and v.archived_at is null and v.status <> 'cancelled' and v.resident_id in (select vet_patient_ids()))
    when 'procedure' then exists (select 1 from procedures p where p.id = p_owner_id and p.resident_id in (select vet_patient_ids()))
    when 'blood_test' then exists (select 1 from blood_tests b where b.id = p_owner_id and b.resident_id in (select vet_patient_ids()))
    else false
  end;
$$;

revoke all on function public.vet_patient_ids() from public, anon;
grant execute on function public.vet_patient_ids() to authenticated, service_role;
revoke all on function public.vet_patients() from public, anon;
grant execute on function public.vet_patients() to authenticated, service_role;
revoke all on function public.vet_patient_history(uuid) from public, anon;
grant execute on function public.vet_patient_history(uuid) to authenticated, service_role;
revoke all on function public.vet_may_see_attachment(text, uuid, text, text, text) from public, anon;
grant execute on function public.vet_may_see_attachment(text, uuid, text, text, text) to authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    alter function public.vet_patient_ids() owner to rls_definer;
    alter function public.vet_patients() owner to rls_definer;
    alter function public.vet_patient_history(uuid) owner to rls_definer;
    alter function public.vet_may_see_attachment(text, uuid, text, text, text) owner to rls_definer;
  end if;
end $$;

drop policy if exists attachments_select_vet on public.attachments;
create policy attachments_select_vet on public.attachments for select to authenticated
  using (
    (select has_permission('vet.patients', 'read'))
    and vet_may_see_attachment(owner_type::text, owner_id, sub_folder, purpose, drive_file_id)
  );

notify pgrst, 'reload schema';
