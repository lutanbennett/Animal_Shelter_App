-- #xprpt t5 (0647): the explorer's weighings subject. Rolls back. Passes by raising 'HARNESS OK report explorer weighings'.
-- Run: node scripts/run-harness.mjs supabase/harness/report_explorer_weighings.sql
-- Callers are authenticated with request.jwt.claims set. This proves NOTHING about anon (anon has no grant on these functions; not tested here).
begin;
do $$
declare u uuid; a uuid; rid uuid; t jsonb; r jsonb; failed boolean; res uuid;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-xw-a', 'ZZ xw A');
  reset role;
  delete from public.user_roles where user_id = u;
  insert into public.residents (shelter_id, name, species) values (a, 'ZZ xw dog', 'dog') returning id into res;
  insert into public.weight (resident_id, date, weight_kg, notes, shelter_id)
    values (res, current_date - 10, 12.5, 'zz secret note', a), (res, current_date - 2, 13, null, a);
  insert into public.weight (resident_id, date, weight_kg, shelter_id, archived_at) values (res, current_date - 3, 99, a, now());
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_xw', 'ZZ xw', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('weighings', 'weighings', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := sqlerrm like '%medical.weight%'; end;
  if not failed then raise exception 'no card was not refused with 42501 naming medical.weight'; end if;

  -- an unrelated card does not open it
  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.procedures', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  failed := false;
  begin perform public.explorer_totals('weighings', 'weighings', 'none', 'month', '[]', current_date - 30, current_date);
  exception when sqlstate '42501' then failed := true; end;
  if not failed then raise exception 'an unrelated card opened weighings'; end if;

  reset role;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.weight', 1, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  t := public.explorer_totals('weighings', 'weighings', 'species', 'month', '[]', current_date - 30, current_date);
  if (t ->> 'total')::int <> 2 then raise exception 'weighings % (want 2, the archived one left out)', t; end if;
  t := public.explorer_totals('weighings', 'weighings', 'none', 'month', '[{"field":"species","op":"eq","value":"cat"}]', current_date - 30, current_date);
  if (t ->> 'total')::int <> 0 then raise exception 'filtered % (want 0)', t; end if;
  r := public.explorer_rows('weighings', 'weighings', 'none', 'month', 'All', '[]', current_date - 30, current_date);
  if (r ->> 'total_count')::int <> 2 or jsonb_array_length(r -> 'rows') <> 2 then raise exception 'drill rows wrong: %', r; end if;
  if r::text like '%secret note%' then raise exception 'a note leaked into the rows'; end if;

  failed := false; begin perform public.explorer_totals('weighings', 'weighings', 'status', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list dimension not refused'; end if;
  failed := false; begin perform public.explorer_totals('weighings', 'cost', 'none', 'month', '[]', current_date - 1, current_date); exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'off-list metric not refused'; end if;
  raise exception 'HARNESS OK report explorer weighings';
end $$;
rollback;
