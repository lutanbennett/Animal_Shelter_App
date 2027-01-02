-- #ntmch t1 (0694): who reads and writes the unplaced documents, with real request.jwt.claims (anon and authenticated). Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/unplaced_documents.sql   (passes by raising 'HARNESS OK ntmch unplaced')
begin;
do $$
declare sh uuid; u uuid; rid uuid; d uuid; d2 uuid; l uuid; v uuid; res uuid; n int; failed boolean; m text[];
begin
  select id into sh from public.shelters order by created_at, id limit 1;
  select id into u from auth.users where email is not null order by created_at limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  delete from public.user_roles where user_id = u;   -- rolled back with everything else

  insert into public.unplaced_documents (shelter_id, drive_file_id, file_name, content_sha256)
    values (sh, 'zz-ntmch-file', 'charges.pdf', repeat('a', 64)) returning id into d;
  insert into public.unplaced_document_lines (shelter_id, document_id, position, animal_as_written, amount) values (sh, d, 0, 'Mali', 350) returning id into l;
  insert into public.residents (name, resident_code, shelter_id) values ('ZZ ntmch', 'ZZN-1', sh) returning id into res;
  insert into public.suppliers (name, is_vet, shelter_id) values ('ZZ ntmch clinic', true, sh) returning id into d2;
  insert into public.clinic_visits (resident_id, clinic_id, appointment_date, status, shelter_id) values (res, d2, now(), 'completed', sh) returning id into v;

  -- anon reads nothing and writes nothing
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin select count(*) into n from public.unplaced_documents; exception when insufficient_privilege then failed := true; end;
  if not failed and n <> 0 then raise exception 'anon reads % unplaced documents', n; end if;
  reset role;

  -- a login holding no card reads nothing and cannot add
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_ntmch_none', 'ZZ none', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from public.unplaced_documents; if n <> 0 then raise exception 'no card reads % documents', n; end if;
  select count(*) into n from public.unplaced_document_lines; if n <> 0 then raise exception 'no card reads % lines', n; end if;
  select count(*) into n from public.unplaced_document_lines_status; if n <> 0 then raise exception 'no card reads % status rows', n; end if;
  failed := false;
  begin perform public.add_unplaced_document('zz-x'); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'no card added a document'; end if;
  reset role;

  -- holding exactly the card: reads, adds idempotently, places on a visit only with medical.visits, a second press refused
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_ntmch_card', 'ZZ card', 'custom') returning id into rid;
  insert into public.role_cards (role_id, card, position, shelter_id) values (rid, 'unplaced_documents', 1, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  select count(*) into n from public.role_permissions where role_id = rid;
  if n <> 1 then raise exception 'the card gave % cells, not exactly one', n; end if;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from public.unplaced_documents where id = d; if n <> 1 then raise exception 'card holder cannot read the document'; end if;
  select missing into m from public.unplaced_document_lines_status where id = l;
  if m is distinct from array['animal', 'date', 'clinic', 'placed'] then raise exception 'wrong missing: %', m; end if;
  d2 := public.add_unplaced_document('zz-ntmch-other', p_content_sha256 => repeat('a', 64));
  if d2 <> d then raise exception 'the same hash made a second document'; end if;
  perform public.fill_unplaced_line(d, 0, p_amount => 999, p_origin => 'extracted');
  select count(*) into n from public.unplaced_document_lines where id = l and amount = 350; if n <> 1 then raise exception 'a reader overwrote a filled amount'; end if;
  failed := false;
  begin perform public.place_unplaced_line(l, 'clinic_visit', v); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'the card alone placed on a visit'; end if;
  failed := false;
  begin perform public.place_unplaced_line(l, 'bill_line', gen_random_uuid()); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'the card alone placed on a bill'; end if;
  reset role;

  insert into public.role_cards (role_id, card, position, shelter_id) values (rid, 'medical_records', 2, sh);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform public.place_unplaced_line(l, 'clinic_visit', v);
  failed := false;
  begin perform public.place_unplaced_line(l, 'clinic_visit', v); exception when check_violation then failed := true; end;
  if not failed then raise exception 'a second press placed the line again'; end if;
  reset role;

  raise exception 'HARNESS OK ntmch unplaced';
end $$;
rollback;
