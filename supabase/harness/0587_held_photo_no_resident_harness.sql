-- #hldrs t3 + #rvhub t3 (0587): a held file may be a photo with no resident (a place, or saved for later); held_files_list() answers an Admin and only an Admin,
-- for their own shelter only, and a login holding cards (any card, however wide) is shown nothing. Rolls back.
-- request.jwt.claims is set with a user (authenticated, per-shelter x-shelter-id) so is_trusted_caller() is NOT true and the shelter policies apply.
-- Run: node scripts/run-harness.mjs supabase/harness/0587_held_photo_no_resident_harness.sql   (passes by raising 'HARNESS OK held photo no resident')
begin;
do $$
declare z uuid; u uuid; a uuid; b uuid; failed boolean; enc uuid; r_admin uuid; r_cards uuid; n int; nm text; hdr text;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-np-a', 'ZZ np A');
  b := public.product_admin_create_shelter('zz-np-b', 'ZZ np B');
  reset role;
  delete from public.user_roles where user_id = u;

  set local role service_role;
  perform public.mark_drive_disconnected(a);
  perform public.mark_drive_disconnected(b);
  -- the three shapes: a place, no place, and the shapes that must still be refused
  insert into public.zones (shelter_id, name) values (a, 'ZZ Zone') returning id into z;
  insert into public.enclosures (shelter_id, name, zone_id) values (a, 'ZZ Test Pen', z) returning id into enc;
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, record_date)
    values (a, 'record', 1, 'zz-place', 'pending_photo', enc, current_date);
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, record_date, last_error)
    values (a, 'record', 1, 'zz-later', 'pending_photo', null, current_date, 'the drive said no');
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, record_date)
    values (b, 'record', 1, 'zz-other-shelter', 'pending_photo', null, current_date);
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id) values (a, 'record', 1, 'zz-nodate', 'pending_photo', null);
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'a pending photo with no date taken was accepted'; end if;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, record_date) values (a, 'record', 1, 'zz-noowner', 'clinic_visit', null, current_date);
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'a clinic visit page with no owner was accepted'; end if;
  failed := false;
  begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_id) values (a, 'bills', 1, 'zz-ownerless', enc);
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'an owner id with no owner type was accepted'; end if;
  reset role;

  -- an Admin login and a login holding cards
  select id into r_admin from public.roles where shelter_id = a and is_admin;
  if r_admin is null then insert into public.roles (shelter_id, key, name, kind, is_admin) values (a, 'zz_np_admin', 'ZZ admin', 'custom', true) returning id into r_admin; end if;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_np_cards', 'ZZ cards', 'custom') returning id into r_cards;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (r_cards, 'bills.all', 2, a), (r_cards, 'resident.record', 2, a), (r_cards, 'photos.shelter_add', 2, a);

  -- not an Admin, with cards: nothing, not even a count
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, r_cards, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*) into n from public.held_files_list();
  if n <> 0 then raise exception 'a login that is not Admin was shown % held files', n; end if;
  reset role;

  -- an Admin: their own shelter's two, the place named, the other shelter's none
  update public.user_roles set role_id = r_admin where user_id = u;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*) into n from public.held_files_list();
  if n <> 2 then raise exception 'the Admin was shown % held files, expected 2', n; end if;
  select owner_name into nm from public.held_files_list() where owner_id = enc;
  if nm is distinct from 'ZZ Test Pen' then raise exception 'the place was not named: %', nm; end if;
  select count(*) into n from public.held_files_list() where last_error = 'the drive said no';
  if n <> 1 then raise exception 'the last reason was not returned'; end if;
  select count(*) into n from public.held_files_list() where owner_type = 'pending_photo' and owner_id is null;
  if n <> 1 then raise exception 'saved-for-later was not listed'; end if;
  -- the same Admin, served as shelter B: B's file is not theirs to see
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  select count(*) into n from public.held_files_list();
  if n <> 0 then raise exception 'an Admin of A was shown % of another shelter''s held files', n; end if;
  -- no login reads the table itself
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform 1 from public.held_files limit 1; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'a login could read held_files directly'; end if;
  reset role;
  raise exception 'HARNESS OK held photo no resident';
end $$;
rollback;
