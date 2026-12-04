-- Rollback harness for 0479 (document_uploads). Dev only; proves the table's own rules, NOT shelter scoping as anon
-- (sets no request.jwt.claims for the service-side inserts, so is_trusted_caller() is true there).
--   node scripts/run-harness.mjs supabase/harness/0479_document_uploads_harness.sql
-- Success is the HARNESS-OK message, raised on purpose so nothing commits.
begin;
do $h$
declare u uuid; s uuid; ok boolean; n int;
begin
  select ur.user_id, ur.shelter_id into u, s from public.user_roles ur where ur.shelter_id is not null limit 1;
  if u is null then raise exception 'HARNESS-SETUP: no user_roles row on dev'; end if;

  insert into public.document_uploads (shelter_id, uploaded_by, drive_file_id, file_name, mime_type, chosen_type)
    values (s, u, 'hx-file-1', 'bill.jpg', 'image/jpeg', 'general_bill');

  -- a type outside the list is refused
  ok := false; begin insert into public.document_uploads (shelter_id, uploaded_by, drive_file_id, file_name, mime_type, chosen_type) values (s, u, 'hx-file-2', 'x.jpg', 'image/jpeg', 'passport'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: unknown type accepted'; end if;

  -- a record link needs both halves
  ok := false; begin update public.document_uploads set record_kind = 'blood_tests' where drive_file_id = 'hx-file-1'; exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: half a record link accepted'; end if;

  -- a suggestion must say who made it; confidence stays within 0..1
  ok := false; begin update public.document_uploads set suggested_type = 'blood_work' where drive_file_id = 'hx-file-1'; exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: suggestion with no author accepted'; end if;
  ok := false; begin update public.document_uploads set suggested_type = 'blood_work', suggested_by = 'h', suggestion_confidence = 1.5 where drive_file_id = 'hx-file-1'; exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: confidence above 1 accepted'; end if;

  -- the same file cannot be filed twice at a shelter
  ok := false; begin insert into public.document_uploads (shelter_id, uploaded_by, drive_file_id, file_name, mime_type, chosen_type) values (s, u, 'hx-file-1', 'bill.jpg', 'image/jpeg', 'general_bill'); exception when unique_violation then ok := true; end;
  if not ok then raise exception 'FAIL: duplicate file accepted'; end if;

  -- an unknown type is allowed to nobody
  if public.upload_type_allowed('passport') then raise exception 'FAIL: unknown type allowed'; end if;

  -- anon holds no grant at all
  ok := false; begin set local role anon; perform 1 from public.document_uploads limit 1; exception when insufficient_privilege then ok := true; end;
  reset role;
  if not ok then raise exception 'FAIL: anon can read'; end if;

  raise exception 'HARNESS-OK 0479';
end $h$;
rollback;
