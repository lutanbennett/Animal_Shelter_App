-- #xprpt t5 (0646): the explorer's hospital stays subject. Rolls back. Passes by raising 'HARNESS OK report explorer hospital stays'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_hospital_stays.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; t jsonb; r jsonb; failed boolean; res uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xh-a', 'ZZ xh A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.residents (shelter_id, name, species) values (a, 'ZZ xh dog', 'dog') returning id into res;
  insert into public.placement_history (resident_id, placement_type, start_date, end_date, notes, shelter_id)
    values (res, 'SendToHospital', now() - interval '10 days', now() - interval '7 days', 'zz secret note', a),
           (res, 'SendToHospital', now() - interval '2 days', null, null, a);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xh', 'ZZ xh', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('hospital_stays', 'stays', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%resident.record%'; end;
  if not failed then raise exception 'no card was not refused with 42501 naming resident.record'; end if;

  -- an unrelated card does not open it
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.procedures', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('hospital_stays', 'stays', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := true; end;
  if not failed then raise exception 'an unrelated card opened hospital stays'; end if;

  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'resident.record', 1, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('hospital_stays', 'stays', 'status', 'month', '[]', current_date - 30, current_date);
  if (t ->> 'total')::int <> 2 then raise exception 'stays % (want 2)', t; end if;
  t := public.explorer_totals('hospital_stays', 'days', 'none', 'month', '[]', current_date - 30, current_date);
  if (t ->> 'total')::numeric <> 5 then raise exception 'days % (want 3 + 2)', t; end if;
  t := public.explorer_totals('hospital_stays', 'stays', 'none', 'month', '[{"field":"status","op":"eq","value":"Still in hospital"}]', current_date - 30, current_date);
  if (t ->> 'total')::numeric <> 1 then raise exception 'filtered % (want 1)', t; end if;
  r := public.explorer_rows('hospital_stays', 'stays', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or jsonb_array_length(r -> 'rows') <> 2 then raise exception 'drill rows wrong: %', r; end if;
  if r::text like '%secret note%' then raise exception 'a note leaked into the rows'; end if;

  failed := false; begin perform public.explorer_totals('hospital_stays', 'stays', 'size', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('hospital_stays', 'cost', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  raise exception 'HARNESS OK report explorer hospital stays';
end $$;
rollback;
