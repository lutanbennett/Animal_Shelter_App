-- NOTE (#wrtst t3): mentions shelter scoping but sets no request.jwt.claims with role=anon, so it proves nothing about anon (CLAUDE.md, Database migrations).
-- #rxcap t8 (0560): an owner-supplied course is left out of both forecasts; an ordinary one (null or false) is counted.
-- Run: node scripts/run-harness.mjs supabase/harness/forecast_owner_supplied.sql
--      (passes by raising 'HARNESS OK forecast owner supplied'). Runs as a trusted caller, so it proves the
--      arithmetic only, nothing about shelter scoping or anon.
begin;
do $$
declare u uuid; sh uuid; rid uuid; res uuid; med uuid; p1 uuid; p2 uuid; p3 uuid; a record; b record;
begin
  select r.shelter_id, r.id into sh, res from residents r
    join resident_current_state s on s.resident_id = r.id
    where s.current_status not in ('Deceased', 'Adopted') order by r.created_at limit 1;
  if res is null then raise exception 'dev has no resident in care'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  insert into public.medication (name, dose_unit, shelter_id) values ('ZZ harness forecast drug', 'tablet', sh) returning id into med;

  -- every day, one round of one tablet; the three differ only in owner_supplied (null, false, true)
  insert into public.prescriptions (resident_id, medication_id, start_date, schedule_unit, schedule_every, dose_quantity)
    values (res, med, current_date, 'day', 1, 1) returning id into p1;
  insert into public.prescriptions (resident_id, medication_id, start_date, schedule_unit, schedule_every, dose_quantity, owner_supplied)
    values (res, med, current_date, 'day', 1, 1, false) returning id into p2;
  insert into public.prescriptions (resident_id, medication_id, start_date, schedule_unit, schedule_every, dose_quantity, owner_supplied)
    values (res, med, current_date, 'day', 1, 1, true) returning id into p3;
  insert into public.prescription_rounds (prescription_id, round_id)
    select x, r.id from unnest(array[p1, p2, p3]) x, (select id from public.rounds where shelter_id = sh order by id limit 1) r
    on conflict do nothing;

  select * into a from medication_forecast(current_date, current_date + 9) where medication_id = med;
  if a.prescription_count is distinct from 2 or a.dose_count is distinct from 20 or a.quantity is distinct from 20 then
    raise exception 'medication_forecast counted % courses, % doses, % quantity', a.prescription_count, a.dose_count, a.quantity;
  end if;

  select id into u from auth.users where email is not null order by created_at limit 1;
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_stock_only', 'ZZ stock only', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'stock.purchasing', 2, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select * into b from stock_medication_forecast(current_date, current_date + 9) where medication_id = med;
  if b.prescription_count is distinct from 2 or b.quantity is distinct from 20 then
    raise exception 'stock_medication_forecast counted % courses, % quantity', b.prescription_count, b.quantity;
  end if;

  -- a medicine whose only courses are owner-supplied drops out altogether
  update public.prescriptions set owner_supplied = true where id in (p1, p2);
  if exists (select 1 from medication_forecast(current_date, current_date + 9) where medication_id = med) then
    raise exception 'an all-owner-supplied medicine still appears';
  end if;
  raise exception 'HARNESS OK forecast owner supplied';
end $$;
rollback;
