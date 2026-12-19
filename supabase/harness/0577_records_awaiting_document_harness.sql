-- #nodoc t38/t40 (0577): the awaiting-document view, its card scoping and shelter scoping, and the narrowed deceased lock.
-- Run: node scripts/run-harness.mjs supabase/harness/0577_records_awaiting_document_harness.sql   (passes by raising 'HARNESS OK records awaiting document')
-- request.jwt.claims is set with role=authenticated on every probe, so is_trusted_caller() is false and the shelter scope applies.
begin;
do $$
declare u uuid; sh uuid; other uuid; rid uuid; rid2 uuid; n int; tot int; dead uuid; dbt uuid; livebt uuid; bid uuid; vis uuid; msg text;
begin
  select id, shelter_id into dead, sh from residents r where exists (select 1 from resident_current_state s where s.resident_id = r.id and s.is_deceased) limit 1;
  if dead is null then raise exception 'dev has no deceased resident'; end if;
  select id into other from shelters where id <> sh limit 1;
  select id into u from auth.users where email is not null order by created_at limit 1;
  delete from public.user_roles where user_id = u;

  -- ---- t40: the lock ----
  insert into blood_tests (resident_id, blood_test_type_id, date, results, shelter_id)
    values (dead, (select id from blood_test_types where shelter_id = sh limit 1), current_date, 'zz late', sh) returning id into dbt;
  -- a deceased resident's blood test is listed as awaiting its report
  select count(*) into n from records_awaiting_document where record_type = 'blood_test' and record_id = dbt;
  if n <> 1 then raise exception 'late blood test is not marked awaiting (%)', n; end if;
  insert into attachments (owner_type, owner_id, purpose, drive_file_id, file_name, shelter_id) values ('blood_test', dbt, 'bill', 'zz-late-1', 'r.pdf', sh);
  select count(*) into n from records_awaiting_document where record_type = 'blood_test' and record_id = dbt;
  if n <> 0 then raise exception 'mark did not clear when the report arrived'; end if;
  begin
    update attachments set file_name = 'x.pdf' where drive_file_id = 'zz-late-1';
    raise exception 'blood test file edit on a deceased resident was allowed';
  exception when restrict_violation then null; end;
  begin
    delete from attachments where drive_file_id = 'zz-late-1';
    raise exception 'blood test file delete on a deceased resident was allowed';
  exception when restrict_violation then null; end;
  begin
    insert into attachments (owner_type, owner_id, drive_file_id, file_name, shelter_id) values ('resident', dead, 'zz-photo-1', 'p.jpg', sh);
    raise exception 'a resident file on a deceased resident was allowed';
  exception when restrict_violation then null; end;

  -- ---- t38: what is marked, what is not ----
  select b.id into bid from bills b where b.shelter_id = sh and b.voided_at is null limit 1;
  if bid is not null then
    update bills set voided_at = now(), void_reason = 'zz' where id = bid;
    select count(*) into n from records_awaiting_document where record_id = bid;
    if n <> 0 then raise exception 'a voided bill is marked'; end if;
  end if;
  insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site)
    select id, now() + interval '7 days', 'scheduled', sh, true from residents where shelter_id = sh limit 1 returning id into vis;
  select count(*) into n from records_awaiting_document where record_id = vis;
  if n <> 0 then raise exception 'a future visit is marked'; end if;
  update clinic_visits set appointment_date = now() - interval '3 days' where id = vis;
  select count(*) into n from records_awaiting_document where record_id = vis and record_type = 'clinic_visit';
  if n <> 1 then raise exception 'a past visit with no file is not marked'; end if;
  update clinic_visits set status = 'cancelled' where id = vis;
  select count(*) into n from records_awaiting_document where record_id = vis;
  if n <> 0 then raise exception 'a cancelled visit is marked'; end if;
  update clinic_visits set status = 'scheduled', archived_at = now() where id = vis;
  select count(*) into n from records_awaiting_document where record_id = vis;
  if n <> 0 then raise exception 'an archived visit is marked'; end if;
  update clinic_visits set archived_at = null where id = vis;
  insert into drive_holding (shelter_id, disconnected_since) values (sh, now()) on conflict (shelter_id) do update set disconnected_since = now();
  insert into held_files (inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id, shelter_id)
    values ('record', 1, 'zz-held', 'clinic_visit', vis, sh);

  insert into attachments (owner_type, owner_id, purpose, drive_file_id, file_name, shelter_id) values ('clinic_visit', vis, 'report', 'zz-rep-1', 'r.pdf', sh);
  select count(*) into n from records_awaiting_document where record_id = vis;
  if n <> 0 then raise exception 'a visit with its report is marked'; end if;
  delete from attachments where drive_file_id = 'zz-rep-1';

  -- ---- card scoping: exactly one card each ----
  select count(*) into tot from records_awaiting_document where shelter_id = sh and record_type = 'blood_test';
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_only_bills', 'ZZ bills only', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from records_awaiting_document where record_type like 'bill%';
  if n = 0 then raise exception 'bills card sees no awaiting bill'; end if;
  select count(*) into n from records_awaiting_document where record_type = 'blood_test';
  if n <> 0 then raise exception 'bills-only login sees blood tests (%)', n; end if;
  select count(*) into n from records_awaiting_document where shelter_id <> sh;
  if n <> 0 then raise exception 'rows from another shelter'; end if;
  reset role;

  delete from public.role_permissions where role_id = rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.blood_tests', 2, sh);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from records_awaiting_document where record_type like 'bill%';
  if n <> 0 then raise exception 'blood-tests-only login sees bills (%)', n; end if;
  select count(*) into n from records_awaiting_document where record_type = 'blood_test';
  if n = 0 then raise exception 'blood tests card sees no awaiting blood test'; end if;
  reset role;

  -- a visit whose file is held (Drive disconnected) is not marked, seen by a login holding exactly medical.visits
  delete from public.role_permissions where role_id = rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.visits', 2, sh);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from records_awaiting_document where record_id = vis;
  if n <> 0 then raise exception 'a visit whose file is held is marked'; end if;
  select count(*) into n from records_awaiting_document where record_type = 'clinic_visit';
  if n = 0 then raise exception 'visits card sees no awaiting visit'; end if;
  reset role;
  delete from held_files where platform_file_id = 'zz-held';
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from records_awaiting_document where record_id = vis;
  if n <> 1 then raise exception 'a visit whose held file was released is not marked again (%)', n; end if;
  reset role;

  -- no card at all: nothing from the cardable types
  delete from public.role_permissions where role_id = rid;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from records_awaiting_document where record_type in ('bill_typed', 'bill_delivery', 'bill_maintenance', 'blood_test');
  if n <> 0 then raise exception 'a login with no card sees % rows', n; end if;
  reset role;

  -- another shelter's header: none of this shelter's rows
  delete from public.role_permissions where role_id = rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, sh), (rid, 'medical.blood_tests', 2, sh);
  if other is not null then
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', other)::text, true);
    select count(*) into n from records_awaiting_document where shelter_id = sh;
    if n <> 0 then raise exception 'saw % rows of another shelter', n; end if;
    reset role;
  end if;

  raise exception 'HARNESS OK records awaiting document';
end $$;
rollback;
