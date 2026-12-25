-- #xprpt t5: the explorer clinic_visits subject, seeded (the card proof 0618 left to t2). Rolls back. Passes by raising 'HARNESS OK report explorer clinic visits'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_clinic_visits.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon.
begin;
do $$
declare u uuid; a uuid; rid uuid; t jsonb; r jsonb; n int; failed boolean; med uuid; res uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xp-cv', 'ZZ xp A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.residents (shelter_id, name, species) values (a, 'ZZ xp dog', 'dog') returning id into res;
  insert into public.clinic_visits (shelter_id, resident_id, appointment_date, status, on_site) values (a, res, now() - interval '3 days', 'completed', true), (a, res, now() - interval '2 days', 'completed', true), (a, res, now() - interval '400 days', 'completed', true);
  insert into public.clinic_visits (shelter_id, resident_id, appointment_date, status, on_site, archived_at) values (a, res, now() - interval '1 day', 'completed', true, now());
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xp_cv', 'ZZ res', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('clinic_visits', 'visits', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%medical.visits%'; end;
  if not failed then raise exception 'clinic_visits without its card was not refused with 42501 naming it'; end if;

  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.visits', 1, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('clinic_visits', 'visits', 'status', 'month', '[]', current_date - 30, current_date);
  select count(*) into n from public.clinic_visits where resident_id = res and archived_at is null and (appointment_date at time zone 'Asia/Bangkok')::date between current_date - 30 and current_date;
  if (t ->> 'total')::int <> 2 or n <> 2 then raise exception 'total % vs plain count % (want 2, archived row excluded)', t ->> 'total', n; end if;
  r := public.explorer_rows('clinic_visits', 'visits', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or jsonb_array_length(r -> 'rows') <> 2 then raise exception 'drill rows wrong: %', r; end if;

  failed := false; begin perform public.explorer_totals('clinic_visits', 'visits', 'cost', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('clinic_visits', 'bills', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  failed := false; begin perform public.explorer_totals('clinic_visits', 'visits', 'none', 'month', '[{"field":"cost","op":"eq","value":"x"}]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list filter field not refused'; end if;
  raise exception 'HARNESS OK report explorer clinic visits';
end $$;
rollback;
