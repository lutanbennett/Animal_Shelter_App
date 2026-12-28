-- #vtmod t4 (0652): what a login holding exactly the visiting_vet card sees, with real request.jwt.claims. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/visiting_vet.sql   (passes by raising 'HARNESS OK vtmod card')
begin;
do $$
declare
  sh uuid; other_sh uuid; u uuid; rid uuid; mine uuid; theirs uuid; doc uuid; doc2 uuid;
  adopted uuid; cancelled uuid; dead uuid; elsewhere uuid; booked uuid; visit uuid; e_adopted uuid; e_dead uuid;
  seen uuid[]; h jsonb; n int; failed boolean; k text;
begin
  select id into sh from public.shelters order by created_at, id limit 1;
  select id into other_sh from public.shelters where id <> sh order by created_at, id limit 1;
  select id into u from auth.users where email is not null order by created_at limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  delete from public.user_roles where user_id = u;   -- rolled back with everything else
  update public.doctors set user_id = null where user_id = u;

  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_vet', 'ZZ vet', 'custom') returning id into rid;
  insert into public.role_cards (role_id, card, position, shelter_id) values (rid, 'visiting_vet', 1, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  select count(*) into n from public.role_permissions where role_id = rid;
  if n <> 1 then raise exception 'the card gave % cells, not exactly one', n; end if;

  insert into public.suppliers (name, is_vet, shelter_id) values ('ZZ my clinic', true, sh) returning id into mine;
  insert into public.suppliers (name, is_vet, shelter_id) values ('ZZ other clinic', true, sh) returning id into theirs;
  insert into public.doctors (name, user_id, shelter_id) values ('ZZ Vet', u, sh) returning id into doc;
  insert into public.doctor_clinics (clinic_id, doctor_id, name_key, shelter_id) values (mine, doc, 'zz vet', sh);

  insert into public.residents (name, resident_code, shelter_id, bio, temperament_notes) values ('ZZ adopted', 'ZZV-1', sh, 'private bio', 'bites') returning id into adopted;
  insert into public.residents (name, resident_code, shelter_id) values ('ZZ cancelled', 'ZZV-2', sh) returning id into cancelled;
  insert into public.residents (name, resident_code, shelter_id) values ('ZZ dead', 'ZZV-3', sh) returning id into dead;
  insert into public.residents (name, resident_code, shelter_id) values ('ZZ elsewhere', 'ZZV-4', sh) returning id into elsewhere;
  insert into public.residents (name, resident_code, shelter_id) values ('ZZ booked', 'ZZV-5', sh) returning id into booked;

  insert into public.clinic_visits (resident_id, clinic_id, appointment_date, status, shelter_id) values (adopted, mine, now() - interval '400 days', 'completed', sh) returning id into visit;
  insert into public.clinic_visits (resident_id, clinic_id, appointment_date, status, shelter_id) values (cancelled, mine, now(), 'cancelled', sh);
  insert into public.clinic_visits (resident_id, clinic_id, appointment_date, status, shelter_id) values (dead, mine, now() - interval '9 days', 'completed', sh);
  insert into public.clinic_visits (resident_id, clinic_id, appointment_date, status, shelter_id) values (elsewhere, theirs, now(), 'completed', sh);
  insert into public.clinic_visits (resident_id, clinic_id, appointment_date, status, shelter_id) values (booked, mine, now() + interval '3 days', 'scheduled', sh);
  insert into public.weight (resident_id, date, weight_kg, shelter_id) values (adopted, current_date, 12.5, sh);
  insert into public.attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, purpose, shelter_id) values
    ('clinic_visit', visit, null, 'zzv-report-file', 'report.pdf', 'report', sh),
    ('clinic_visit', visit, null, 'zzv-bill-file', 'bill.pdf', 'bill', sh),
    ('resident', adopted, 'Medical', 'zzv-medical-photo', 'm.jpg', 'bill', sh),
    ('resident', adopted, 'Shelter', 'zzv-shelter-photo', 's.jpg', 'bill', sh);

  select id into e_adopted from public.enclosures e where e.shelter_id = sh and e.name = 'Adopted';
  select id into e_dead from public.enclosures e where e.shelter_id = sh and e.name = 'Deceased';
  insert into public.placement_history (resident_id, placement_type, enclosure_id, start_date, shelter_id) values
    (adopted, 'Adopt', e_adopted, now(), sh), (dead, 'Deceased', e_dead, now(), sh);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  select array_agg(id order by resident_code) into seen from public.vet_patients();
  if seen is distinct from array[adopted, booked] then raise exception 'wrong patients: % (want adopted, booked)', seen; end if;
  select public.vet_patient_history(adopted) into h;
  if jsonb_array_length(h->'visits') <> 1 or jsonb_array_length(h->'weights') <> 1 then raise exception 'history missing: %', h; end if;
  select string_agg(f->>'drive_file_id', ',' order by f->>'drive_file_id') into k from jsonb_array_elements(h->'files') f;
  if k is distinct from 'zzv-medical-photo,zzv-report-file' then raise exception 'wrong history files: %', k; end if;
  foreach rid in array array[cancelled, dead, elsewhere] loop
    if public.vet_patient_history(rid) is not null then raise exception 'history given for a non-patient %', rid; end if;
  end loop;

  -- attachments as the file routes read them: report and medical photo, not the bill, not the shelter photo
  select string_agg(drive_file_id, ',' order by drive_file_id) into k from public.attachments where drive_file_id like 'zzv-%';
  if k is distinct from 'zzv-medical-photo,zzv-report-file' then raise exception 'wrong attachments: %', k; end if;
  if not public.can_see_drive_file('zzv-report-file') then raise exception 'report not openable'; end if;
  if public.can_see_drive_file('zzv-bill-file') then raise exception 'bill openable'; end if;

  -- no money, contacts or location, and nothing by the tables themselves
  foreach k in array array['residents','clinic_visits','suppliers','contacts','bills','bill_lines','placement_history','current_placement','enclosures','zones','medication','doctor_clinics','weight','prescriptions'] loop
    failed := false;
    begin execute format('select count(*) from public.%I', k) into n; exception when insufficient_privilege then n := 0; end;
    if n <> 0 then raise exception 'the vet reads % rows of %', n, k; end if;
  end loop;

  -- the vet cannot change their own clinic
  failed := false;
  begin insert into public.doctor_clinics (clinic_id, doctor_id, name_key, shelter_id) values (theirs, doc, 'zz vet', sh); exception when others then failed := true; end;
  if not failed then raise exception 'the vet added a clinic to themselves'; end if;

  -- another shelter in the header, and no header: nothing
  if other_sh is not null then
    perform set_config('request.headers', json_build_object('x-shelter-id', other_sh)::text, true);
    select count(*) into n from public.vet_patients();
    if n <> 0 then raise exception 'another shelter shows % patients', n; end if;
  end if;
  perform set_config('request.headers', '{}', true);
  select count(*) into n from public.vet_patients();
  if n <> 0 then raise exception 'no header shows % patients', n; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);

  -- anon cannot even call them
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin perform * from public.vet_patients(); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon may call vet_patients'; end if;
  begin select count(*) into n from public.attachments where drive_file_id like 'zzv-%'; exception when insufficient_privilege then n := 0; end;
  if n <> 0 then raise exception 'anon reads vet attachments'; end if;
  reset role;

  -- leaving the clinic empties the list; losing the card does too
  update public.doctor_clinics set active = false where doctor_id = doc;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  select count(*) into n from public.vet_patients();
  if n <> 0 then raise exception 'left the clinic but still sees %', n; end if;
  reset role;
  update public.doctor_clinics set active = true where doctor_id = doc;
  delete from public.role_cards where role_id in (select role_id from public.user_roles where user_id = u and shelter_id = sh);
  set local role authenticated;
  select count(*) into n from public.vet_patients();
  if n <> 0 then raise exception 'no card but sees %', n; end if;
  if public.vet_patient_history(adopted) is not null then raise exception 'no card but reads history'; end if;
  reset role;

  -- "only Admin changes a login doctor's clinics": a login holding clinics.doctors (and the list) still cannot
  insert into public.role_permissions (role_id, activity, level, shelter_id)
    select ur.role_id, a.activity, a.level, sh from public.user_roles ur,
      (values ('clinics.doctors', 2), ('clinics.list', 2)) a(activity, level) where ur.user_id = u and ur.shelter_id = sh;
  set local role authenticated;
  failed := false;
  begin insert into public.doctor_clinics (clinic_id, doctor_id, name_key, shelter_id) values (theirs, doc, 'zz vet', sh); exception when others then failed := true; end;
  if not failed then raise exception 'clinics.doctors added a clinic to a login doctor'; end if;
  update public.doctor_clinics set active = false where doctor_id = doc;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'clinics.doctors changed a login doctor''s clinic'; end if;
  reset role;

  raise exception 'HARNESS OK vtmod card';
end $$;
rollback;
