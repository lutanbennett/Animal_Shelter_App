-- #orgcl switch (0564): a clinics-card login over the one organisation record. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/organisation_clinic_switch.sql  (passes by raising 'HARNESS OK orgcl switch')
-- It sets request.jwt.claims (role=authenticated) and an x-shelter-id header, so the per-shelter policies apply.
begin;
do $$
declare u uuid; a uuid; rid uuid; flagged uuid; plain uuid; n int; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-orgcl-s', 'ZZ orgcl S');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.suppliers (shelter_id, name) values (a, 'ZZ Plain') returning id into plain;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_orgcl', 'ZZ orgcl', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'clinics.list', 2, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  insert into public.suppliers (name, is_clinic, phone) values ('ZZ Clinic', true, '1') returning id into flagged;
  select count(*) into n from public.supplier_clinic_details where supplier_id = flagged and name = 'ZZ Clinic';
  if n <> 1 then raise exception 'details row did not follow the flag'; end if;
  select count(*) into n from public.suppliers where id = plain;
  if n <> 0 then raise exception 'clinics card read an unflagged supplier'; end if;
  select count(*) into n from public.clinics where id = flagged and contact_info = '1';
  if n <> 1 then raise exception 'compatibility view does not show the clinic'; end if;

  update public.suppliers set name = 'ZZ Clinic renamed' where id = flagged;
  select count(*) into n from public.supplier_clinic_details where supplier_id = flagged and name = 'ZZ Clinic renamed';
  if n <> 1 then raise exception 'rename not copied to the details'; end if;

  -- the column guard: not the clinics card's columns
  failed := false;
  begin update public.suppliers set archived_at = now() where id = flagged;
  exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'clinics card archived an organisation'; end if;
  failed := false;
  begin update public.suppliers set is_clinic = false where id = flagged;
  exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'clinics card un-flagged without remove_clinic'; end if;

  perform public.remove_clinic(flagged);
  reset role;
  if (select is_clinic from public.suppliers where id = flagged) then raise exception 'remove_clinic did not un-flag'; end if;

  -- a doctor link holds the flag on (the claims are cleared, so this is the trusted caller again)
  perform set_config('request.jwt.claims', '', true);
  update public.suppliers set is_clinic = true where id = flagged;
  insert into public.doctors (shelter_id, name) values (a, 'ZZ Doc');
  insert into public.doctor_clinics (clinic_id, doctor_id, shelter_id) select flagged, id, a from public.doctors where shelter_id = a;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  failed := false;
  begin perform public.remove_clinic(flagged);
  exception when foreign_key_violation then failed := true; end;
  if not failed then raise exception 'a clinic with a doctor was removed'; end if;

  -- read level removes nothing
  reset role;
  update public.role_permissions set level = 1 where role_id = rid;
  set local role authenticated;
  failed := false;
  begin perform public.remove_clinic(flagged);
  exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'read level removed a clinic'; end if;
  reset role;
  raise exception 'HARNESS OK orgcl switch';
end $$;
rollback;
