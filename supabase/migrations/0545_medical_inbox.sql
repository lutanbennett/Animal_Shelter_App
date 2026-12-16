-- consumer: none (nothing reads this yet; the medical-triage feature stream reads and writes medical_inbox, the email handler in worker/index.mjs fills it)
--
-- #mdocs t3: medical_inbox, where a document sits between ARRIVING by email at medical@ and being FILED. docs/decisions/2026-12-16-medical-inbox-schema.md.
-- A person says which resident it is about and which of four things it is (a vet bill, a blood test, a procedure result, a vet report) and it then
-- files down a path that already exists. THIS TABLE DOES NOT FILE ANYTHING AND DECIDES NO ACCESS: the app moves a row on, and which card may triage is
-- the Director's decision (#mdocs t2), made later as a policy in its own migration.
--   Not bills_inbox: a vet report is not a bill and whoever triages bills@ must never see a medical record, so the two queues stay two tables.
--   resident_id is NULLABLE and not_about_one_animal is a valid ANSWER (a bulk vaccine invoice), so those documents can leave the queue.
--   Nothing expires and nothing is deleted by a job: a row leaves the queue only by being filed or set aside by a person.
--   (shelter_id, email_message_id) is unique, "<Message-ID>#<n>" as in 0544, so one message arriving twice adds nothing.
--   The DOCUMENT is kept (drive_file_id and what the file is), apart from any value read off it. field_origin says per field whether a person typed it
--   or a model extracted it, so a later re-run never overwrites a typed one. No model is built here.
--   Age: received_at, and an index over the waiting rows oldest first, so a count and the oldest are cheap.
-- Re-runnable. To undo, in a new file: drop table medical_inbox.

create table if not exists public.medical_inbox (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  received_at timestamptz not null default now(),
  source text not null default 'email' check (source in ('email', 'app')),
  email_from text check (email_from is null or length(email_from) <= 320),
  email_to text check (email_to is null or length(email_to) <= 320),
  email_subject text check (email_subject is null or length(email_subject) <= 500),
  email_message_id text check (email_message_id is null or length(email_message_id) <= 1000),
  -- the original document, kept as received
  drive_file_id text not null check (length(drive_file_id) <= 200),
  file_name text check (file_name is null or length(file_name) <= 500),
  mime_type text check (mime_type is null or length(mime_type) <= 200),
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  -- the triage answer. null doc_type = not yet said.
  doc_type text check (doc_type is null or doc_type in ('vet_bill', 'blood_test', 'procedure_result', 'vet_report')),
  resident_id uuid references public.residents (id) on delete set null,
  not_about_one_animal boolean not null default false,
  triaged_by uuid references auth.users (id),
  triaged_at timestamptz,
  -- values read off the document, and for each field whether a person typed it or a model extracted it
  fields jsonb not null default '{}'::jsonb check (jsonb_typeof(fields) = 'object'),
  field_origin jsonb not null default '{}'::jsonb check (jsonb_typeof(field_origin) = 'object'),
  extracted_by text check (extracted_by is null or length(extracted_by) <= 200),
  extracted_at timestamptz,
  -- where it went. A row is waiting while both are null.
  filed_at timestamptz,
  filed_to_type text check (filed_to_type is null or filed_to_type in ('bills_inbox', 'blood_tests', 'procedures', 'clinic_visit_report')),
  filed_to_id uuid,
  set_aside_at timestamptz,
  set_aside_note text check (set_aside_note is null or length(set_aside_note) <= 1000),
  constraint medical_inbox_one_answer check (not (not_about_one_animal and resident_id is not null)),
  constraint medical_inbox_one_exit check (not (filed_at is not null and set_aside_at is not null)),
  constraint medical_inbox_filed_says_where check ((filed_at is null) = (filed_to_type is null))
);

create unique index if not exists medical_inbox_email_message_idx on public.medical_inbox (shelter_id, email_message_id) where email_message_id is not null;
create index if not exists medical_inbox_waiting_idx on public.medical_inbox (shelter_id, received_at) where filed_at is null and set_aside_at is null;
create index if not exists medical_inbox_resident_idx on public.medical_inbox (resident_id) where resident_id is not null;

alter table public.medical_inbox enable row level security;
revoke all on public.medical_inbox from anon, authenticated, service_role;
grant select, insert, update on public.medical_inbox to authenticated;
grant all on public.medical_inbox to service_role;

-- Only Admin (outside the card system) reaches rows until the Director names the card (#mdocs t2): a later migration adds that card's policy.
-- No card is guessed here, and no card means no login but Admin and the service role reads a medical record.
drop policy if exists medical_inbox_admin on public.medical_inbox;
create policy medical_inbox_admin on public.medical_inbox for all to authenticated
  using ((select is_admin()) and shelter_id = public.current_shelter_id())
  with check ((select is_admin()) and shelter_id = public.current_shelter_id());

-- The policy for the rls_definer owner role every RLS table carries (0375).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.medical_inbox;
    create policy definer_all on public.medical_inbox for all to rls_definer using (true) with check (true);
  end if;
end $$;
