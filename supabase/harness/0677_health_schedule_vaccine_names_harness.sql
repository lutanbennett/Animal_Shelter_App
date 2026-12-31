-- #hsvax t1 (0677): a login holding only view_health_schedule sees vaccination_due rows; a login with neither that card nor
-- the types card sees none; neither sees another shelter's rows. Dev only, rolled back.
-- Run: node scripts/run-harness.mjs supabase/harness/0677_health_schedule_vaccine_names_harness.sql  (passes by raising HARNESS-OK)
-- request.jwt.claims is role=authenticated on every probe, so is_trusted_caller() is false and the shelter scope applies.
begin;
do $h$
declare u uuid; sh uuid; other uuid; rid uuid; res uuid; mine uuid; theirs uuid; n int; m int; types int;
begin
  select r.shelter_id, r.id into sh, res from public.residents r join public.resident_current_state c on c.resident_id = r.id
    where c.current_status not in ('Deceased', 'Adopted') limit 1;
  if res is null then raise exception 'HARNESS-SETUP: no live resident on dev'; end if;
  select id into other from public.shelters where id <> sh limit 1;
  if other is null then raise exception 'HARNESS-SETUP: dev has no second shelter'; end if;
  select id into u from auth.users where email is not null order by created_at limit 1;
  delete from public.user_roles where user_id = u;
  delete from public.product_admins where user_id = u;

  insert into public.immunization_types (shelter_id, name, is_mandatory, interval_months) values (sh, 'ZZ harness mine', true, 12) returning id into mine;
  insert into public.immunization_types (shelter_id, name, is_mandatory, interval_months) values (other, 'ZZ harness theirs', true, 12) returning id into theirs;

  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_hsvax_card', 'ZZ health schedule only', 'custom') returning id into rid;
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  perform public.set_role_cards(rid, array['view_health_schedule']);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  if public.has_permission('reference.types', 'read') then raise exception 'HARNESS-SETUP: the card login holds reference.types'; end if;
  select count(*) into n from public.immunization_types;
  if n <> 0 then raise exception 'FAIL: the card opens the types table itself (% rows, cost included)', n; end if;
  select count(*), count(*) filter (where immunization_type_id = mine and resident_id = res) into n, m from public.vaccination_due;
  if n = 0 or m <> 1 then raise exception 'FAIL: card login sees % rows, % for the harness vaccine', n, m; end if;
  select count(*) into m from public.vaccination_due v
    where v.immunization_type_id = theirs or not exists (select 1 from public.residents r where r.id = v.resident_id and r.shelter_id = sh);
  if m <> 0 then raise exception 'FAIL: % rows from another shelter', m; end if;
  select count(*) into types from public.picker_immunization_types where id = theirs;
  if types <> 0 then raise exception 'FAIL: another shelter''s vaccine type is readable'; end if;

  -- Neither card: residents readable, no immunizations and no types.
  reset role;
  perform set_config('request.jwt.claims', '', true);
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_hsvax_none', 'ZZ residents only', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  if not exists (select 1 from public.residents where id = res) then raise exception 'HARNESS-SETUP: residents-only login cannot read the resident'; end if;
  select count(*) into m from public.vaccination_due;
  if m <> 0 then raise exception 'FAIL: a login with neither card sees % rows', m; end if;

  raise exception 'HARNESS-OK: card login saw % vaccination rows, login with neither saw 0, none from another shelter', n;
end
$h$;
rollback;
