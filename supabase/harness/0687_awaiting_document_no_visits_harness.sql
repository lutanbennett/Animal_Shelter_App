-- #vwait (0687): a clinic visit is never listed as waiting for a document; bills, blood tests and residents without a photo still are,
-- each only for its own card and its own shelter. Takes over the list half of 0577's harness. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0687_awaiting_document_no_visits_harness.sql   (passes by raising 'HARNESS OK awaiting document, no visits')
-- request.jwt.claims is set with role=authenticated on every probe, so is_trusted_caller() is false and the shelter scope applies.
begin;
do $$
declare
  u uuid; sh uuid; other uuid; rid uuid; rid2 uuid; res uuid; vis uuid; bt uuid; bid uuid; n int; c record;
begin
  select r.id, r.shelter_id into res, sh from residents r join resident_current_state s on s.resident_id = r.id where not s.is_deceased and exists (select 1 from blood_test_types t where t.shelter_id = r.shelter_id) limit 1;
  select id into other from shelters where id <> sh limit 1;
  select id into u from auth.users where email is not null order by created_at limit 1;
  delete from public.user_roles where user_id = u;

  insert into clinic_visits (resident_id, appointment_date, status, shelter_id, on_site) values (res, now() - interval '3 days', 'completed', sh, true) returning id into vis;
  insert into blood_tests (resident_id, blood_test_type_id, date, results, shelter_id)
    values (res, (select id from blood_test_types where shelter_id = sh limit 1), current_date, 'zz vwait', sh) returning id into bt;
  insert into bills (shelter_id, amount, bill_date, note) values (sh, 1, current_date, 'zz vwait') returning id into bid;
  update residents set profile_photo_drive_file_id = null where id = res;

  -- what is listed, and what is not
  select count(*) into n from records_awaiting_document where record_type = 'clinic_visit' or record_id = vis;
  if n <> 0 then raise exception 'clinic visits are listed (%)', n; end if;
  for c in select * from (values (bt, 'blood_test'), (bid, 'bill_typed'), (res, 'resident_photo')) x(id, kind) loop
    select count(*) into n from records_awaiting_document where record_id = c.id and record_type = c.kind;
    if n <> 1 then raise exception '% is not listed (%)', c.kind, n; end if;
  end loop;
  select count(*) into n from records_awaiting_document_counts where record_type = 'clinic_visit';
  if n <> 0 then raise exception 'clinic visits are counted'; end if;
  -- the number on What is waiting is the list's own length
  select (select waiting from private.waiting_counts_for(sh) where queue = 'documents.awaiting') - (select count(*) from records_awaiting_document where shelter_id = sh) into n;
  if n <> 0 then raise exception 'What is waiting differs from the list by %', n; end if;

  -- one card at a time
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_vwait', 'ZZ vwait', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  for c in select * from (values ('medical.visits', 0, 0), ('bills.all', 0, 1), ('medical.blood_tests', 1, 0)) x(activity, tests, bills) loop
    delete from public.role_permissions where role_id = rid;
    insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, c.activity, 2, sh);
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
    set local role authenticated;
    select count(*) into n from records_awaiting_document where record_id = bt;
    if n <> c.tests then raise exception '% sees % of the blood test', c.activity, n; end if;
    select count(*) into n from records_awaiting_document where record_id = bid;
    if n <> c.bills then raise exception '% sees % of the bill', c.activity, n; end if;
    select count(*) into n from records_awaiting_document where record_type = 'clinic_visit' or shelter_id <> sh;
    if n <> 0 then raise exception '% sees a visit or another shelter (%)', c.activity, n; end if;
    if other is not null then
      perform set_config('request.headers', json_build_object('x-shelter-id', other)::text, true);
      select count(*) into n from records_awaiting_document where shelter_id = sh;
      if n <> 0 then raise exception '% at another shelter sees % rows of this one', c.activity, n; end if;
    end if;
    reset role;
  end loop;

  raise exception 'HARNESS OK awaiting document, no visits';
end $$;
rollback;
