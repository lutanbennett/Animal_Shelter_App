-- #mdocs t3 (0545): medical_inbox shape. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0545_medical_inbox_harness.sql   (passes by raising 'HARNESS OK medical_inbox')
-- SCOPE: this proves the table's constraints as the owner role. It claims NOTHING about anon or shelter scoping (no request.jwt.claims is set), and
-- the policy is Admin-only by design, so the access side is proved when the card policy lands.
begin;
do $$
declare s uuid; r uuid; i1 uuid; failed boolean; n int;
begin
  select id into s from public.shelters order by created_at limit 1;
  select id into r from public.residents where shelter_id = s limit 1;
  -- nullable resident, and "not about one animal" is a valid answer
  insert into public.medical_inbox (shelter_id, drive_file_id, email_message_id, doc_type, not_about_one_animal)
    values (s, 'zz-f1', 'zz-msg#1', 'vet_bill', true) returning id into i1;
  insert into public.medical_inbox (shelter_id, drive_file_id) values (s, 'zz-f2');
  -- the same message twice adds nothing
  failed := false;
  begin insert into public.medical_inbox (shelter_id, drive_file_id, email_message_id) values (s, 'zz-f1b', 'zz-msg#1');
  exception when unique_violation then failed := true; end;
  if not failed then raise exception 'duplicate Message-ID was accepted'; end if;
  -- a named animal and "not one animal" cannot both be said
  if r is not null then
    failed := false;
    begin update public.medical_inbox set resident_id = r where id = i1;
    exception when check_violation then failed := true; end;
    if not failed then raise exception 'resident and not_about_one_animal both accepted'; end if;
  end if;
  -- an unknown type is refused
  failed := false;
  begin insert into public.medical_inbox (shelter_id, drive_file_id, doc_type) values (s, 'zz-f3', 'invoice');
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'unknown doc_type accepted'; end if;
  -- filed needs a destination, and cannot also be set aside
  failed := false;
  begin update public.medical_inbox set filed_at = now() where id = i1;
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'filed without a destination accepted'; end if;
  update public.medical_inbox set filed_at = now(), filed_to_type = 'bills_inbox', filed_to_id = gen_random_uuid() where id = i1;
  failed := false;
  begin update public.medical_inbox set set_aside_at = now() where id = i1;
  exception when check_violation then failed := true; end;
  if not failed then raise exception 'filed and set aside both accepted'; end if;
  -- a typed value is recorded as typed
  update public.medical_inbox set fields = '{"visit_date":"2026-12-01"}', field_origin = '{"visit_date":"typed"}' where id = i1;
  -- the waiting count and the oldest: only the unfiled row waits
  select count(*) into n from public.medical_inbox where shelter_id = s and filed_at is null and set_aside_at is null and drive_file_id like 'zz-%';
  if n <> 1 then raise exception 'waiting count wrong: %', n; end if;
  raise exception 'HARNESS OK medical_inbox';
end $$;
rollback;
