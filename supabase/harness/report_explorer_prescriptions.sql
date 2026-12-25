-- #xprpt t5 (0633): the explorer's prescriptions subject. Rolls back. Passes by raising 'HARNESS OK report explorer prescriptions'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_prescriptions.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; t jsonb; r jsonb; n int; failed boolean; med uuid; res uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xp-a', 'ZZ xp A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.medication (shelter_id, name) values (a, 'ZZ xp med') returning id into med;
  insert into public.residents (shelter_id, name, species) values (a, 'ZZ xp dog', 'dog') returning id into res;
  insert into public.prescriptions (shelter_id, resident_id, medication_id, start_date) values (a, res, med, current_date - 3), (a, res, med, current_date - 2), (a, res, med, current_date - 400);
  insert into public.prescriptions (shelter_id, resident_id, medication_id, start_date, archived_at) values (a, res, med, current_date - 1, now());
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xp_res', 'ZZ res', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('prescriptions', 'prescriptions', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%medical.prescriptions%'; end;
  if not failed then raise exception 'prescriptions without its card was not refused with 42501 naming it'; end if;

  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.prescriptions', 1, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('prescriptions', 'prescriptions', 'medication', 'month', '[]', current_date - 30, current_date);
  select count(*) into n from public.prescriptions where resident_id = res and archived_at is null and start_date between current_date - 30 and current_date;
  if (t ->> 'total')::int <> 2 or n <> 2 then raise exception 'total % vs plain count % (want 2, archived row excluded)', t ->> 'total', n; end if;
  r := public.explorer_rows('prescriptions', 'prescriptions', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or jsonb_array_length(r -> 'rows') <> 2 then raise exception 'drill rows wrong: %', r; end if;

  failed := false; begin perform public.explorer_totals('prescriptions', 'prescriptions', 'sex', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('prescriptions', 'doses', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  failed := false; begin perform public.explorer_totals('prescriptions', 'prescriptions', 'none', 'month', '[{"field":"cost","op":"eq","value":"x"}]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list filter field not refused'; end if;
  raise exception 'HARNESS OK report explorer prescriptions';
end $$;
rollback;
