-- Rollback harness for 0482 (the anonymous website update inbox). Dev only. It proves the two tables' OWN rules; it does
-- NOT prove shelter scoping as anon (it sets no request.jwt.claims, so is_trusted_caller() is true for these writes, and
-- the per-shelter restrictive policies stand aside — docs/decisions/2026-11-22-scoping-harness-claims.md).
--   node scripts/run-harness.mjs supabase/harness/0482_adoption_update_submissions_harness.sql
-- Success is the HARNESS-OK message, raised on purpose so nothing commits.
begin;
do $h$
declare s uuid; u uuid; sub uuid; ok boolean; n int; st text;
begin
  select ur.shelter_id, ur.user_id into s, u from public.user_roles ur where ur.shelter_id is not null limit 1;
  if s is null then raise exception 'HARNESS-SETUP: no user_roles row with a shelter on dev'; end if;

  -- The ordinary case: anonymous, no email, no name, just words and which animal they say it is about.
  insert into public.adoption_update_submissions (shelter_id, about, note)
    values (s, 'Bobby, the brown dog', 'He is settling in well and loves the beach.')
    returning id into sub;
  select state into st from public.adoption_update_submissions where id = sub;
  if st <> 'new' then raise exception 'FAIL: a fresh submission is % and not new', st; end if;

  -- NULL means "not given", not an empty string: every optional field round-trips as null.
  select count(*) into n from public.adoption_update_submissions
    where id = sub and sender_name is null and sender_email is null and matched_contact_id is null
      and adoption_update_id is null and reviewed_by is null and reviewed_at is null;
  if n <> 1 then raise exception 'FAIL: an optional field was back-filled rather than left null'; end if;

  -- "about" is the one thing the visitor must say, and it may not be blank or whitespace.
  ok := false; begin insert into public.adoption_update_submissions (shelter_id, about) values (s, '   '); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: a blank "about" was accepted'; end if;
  ok := false; begin insert into public.adoption_update_submissions (shelter_id, about, note) values (s, repeat('x', 201), null); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: an over-long "about" was accepted'; end if;

  -- An email, when given, must look like one, and 320 characters is the ceiling.
  ok := false; begin insert into public.adoption_update_submissions (shelter_id, about, sender_email) values (s, 'Bobby', 'not an email'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: a malformed email was accepted'; end if;
  ok := false; begin insert into public.adoption_update_submissions (shelter_id, about, sender_email) values (s, 'Bobby', repeat('a', 315) || '@b.com'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: an over-long email was accepted'; end if;

  -- The words have a ceiling too.
  ok := false; begin insert into public.adoption_update_submissions (shelter_id, about, note) values (s, 'Bobby', repeat('x', 4001)); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: an over-long note was accepted'; end if;

  -- quarantined is a real state and takes no update: that is the stretch's whole point.
  update public.adoption_update_submissions set state = 'quarantined', sender_email = 'stranger@example.invalid' where id = sub;
  select count(*) into n from public.adoption_update_submissions where id = sub and state = 'quarantined' and adoption_update_id is null;
  if n <> 1 then raise exception 'FAIL: a quarantined submission could not be left unattached'; end if;

  -- A state outside the four is refused.
  ok := false; begin update public.adoption_update_submissions set state = 'published' where id = sub; exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: an unknown state was accepted'; end if;

  -- 'attached' and the update it became are both-or-neither, in both directions.
  ok := false; begin update public.adoption_update_submissions set state = 'attached' where id = sub; exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: attached with no update row was accepted'; end if;
  update public.adoption_update_submissions set state = 'new' where id = sub;
  if not exists (select 1 from public.adoption_updates) then raise exception 'HARNESS-SETUP: no adoption_updates row on dev to point at'; end if;
  ok := false;
  begin
    update public.adoption_update_submissions set adoption_update_id = (select id from public.adoption_updates limit 1) where id = sub;
  exception when check_violation then ok := true;
  end;
  if not ok then raise exception 'FAIL: an update row was named while the state stayed new'; end if;

  -- Who reviewed it and when are both-or-neither.
  ok := false; begin update public.adoption_update_submissions set reviewed_at = now() where id = sub; exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: a review time with no reviewer was accepted'; end if;

  -- The files table: the same Drive file cannot be registered twice at one shelter.
  insert into public.adoption_update_submission_files (shelter_id, submission_id, drive_file_id, file_name, mime_type)
    values (s, sub, 'hx-0482-file-1', 'bobby.jpg', 'image/jpeg');
  ok := false;
  begin insert into public.adoption_update_submission_files (shelter_id, submission_id, drive_file_id, file_name, mime_type)
    values (s, sub, 'hx-0482-file-1', 'bobby.jpg', 'image/jpeg'); exception when unique_violation then ok := true; end;
  if not ok then raise exception 'FAIL: the same Drive file was registered twice'; end if;

  -- The attachment it became, and when, are both-or-neither.
  ok := false; begin update public.adoption_update_submission_files set attachment_id = gen_random_uuid() where drive_file_id = 'hx-0482-file-1'; exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: an attachment id with no time was accepted'; end if;

  -- Deleting a submission takes its files with it; nothing is orphaned.
  delete from public.adoption_update_submissions where id = sub;
  select count(*) into n from public.adoption_update_submission_files where submission_id = sub;
  if n <> 0 then raise exception 'FAIL: % file row(s) survived the submission', n; end if;

  -- anon holds no grant on either table: a stranger never writes here directly, only the service role does.
  ok := false; begin set local role anon; perform 1 from public.adoption_update_submissions limit 1; exception when insufficient_privilege then ok := true; end;
  reset role;
  if not ok then raise exception 'FAIL: anon can read the submissions table'; end if;
  ok := false; begin set local role anon; perform 1 from public.adoption_update_submission_files limit 1; exception when insufficient_privilege then ok := true; end;
  reset role;
  if not ok then raise exception 'FAIL: anon can read the submission files table'; end if;

  -- A login holding no card reads nothing: every select policy asks has_permission('resident.adoption_news').
  ok := false;
  begin
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid()::text, 'role', 'authenticated')::text, true);
    select count(*) into n from public.adoption_update_submissions;
    ok := (n = 0);
  exception when insufficient_privilege then ok := true;
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  if not ok then raise exception 'FAIL: a login with no card read % submission row(s)', n; end if;

  raise exception 'HARNESS-OK 0482';
end $h$;
rollback;
