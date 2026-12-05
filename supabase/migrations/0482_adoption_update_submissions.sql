-- consumer: none yet. The app half (#adupd, stream adopter-update-form) inserts from the anonymous form on the public
-- adoption page with the service role, and the staff inbox reads, attaches and declines. Nothing reads or writes these
-- two tables today.
--
-- #adupd SCHEMA HALF. The inbox behind the anonymous update form on the website.
-- Lutan, 2026-12-05: "I want an anonymous form on the website. An adopter or fosterer can add updates to that form and
-- then it passes into the system for a staff member to vet, attach to the animal and approve." And: "put a form on the
-- adoption page, they provide all the updates, it's reviewed and attached to a resident by staff. That would also
-- constitute the approval step for publishing. The form can be anonymous."
--
-- WHY A NEW TABLE AND NOT A NULLABLE adoption_updates.resident_id. A submission has NO resident until a staff member
-- attaches it: that is the whole point of the vetting step. adoption_updates.resident_id is `not null` (0097) and every
-- existing read of that table assumes an animal, so making it nullable would ask a dozen queries to learn to skip rows
-- that are not yet part of any animal's record. An inbox of its own keeps an untrusted, unvetted, anonymous row OUT of
-- the animal's record until a person holding the card puts it there. Attaching writes an ordinary adoption_updates row
-- through the activity's own path; nothing here is ever read by the public views.
--
-- HOW A STRANGER WRITES WITHOUT ANY GRANT TO anon. Exactly as the shelter enquiry does (0427): these tables grant anon
-- and authenticated nothing for insert. The only writer is the service role, from ONE named call site in the app,
-- recorded in serviceRoleSites in docs/hard-coded-security-registry.json, with its own honeypot, per-caller throttle and
-- file checks. The database therefore never accepts an anonymous write directly.
--
-- WHO MAY VET. resident.adoption_news at edit, which is the activity the existing adoption-update save asks
-- (src/app/residents/[id]/adoption-updates/actions.ts). The policies name has_permission() themselves, one per command,
-- so CI's hard-coded-security and tenancy checks can read the card test in the policy text (0480's lesson). No role key
-- appears anywhere in this file.
--
-- THE STRETCH HE ASKED FOR. sender_email is optional, because he said twice that the form may be anonymous. When an
-- email IS given, the app matches it against live contacts as it saves and stores matched_contact_id. An email that
-- matches nothing sets state = 'quarantined'. NO email given is not a mismatch, so it is not quarantined: it goes into
-- the ordinary queue and the inbox says "no email given" on the row.
--
-- Per-shelter: both tables carry shelter_id and get 0392's restrictive policies, written here the way 0480 wrote them.
-- Additive: two new tables, nothing altered. Re-runnable throughout.
-- TO UNDO: drop table public.adoption_update_submission_files, then public.adoption_update_submissions.

create table if not exists public.adoption_update_submissions (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  created_at timestamptz not null default now(),
  -- What the visitor typed. Every one of these is the visitor's own words and is never trusted as a reference to a row.
  sender_name text check (sender_name is null or char_length(btrim(sender_name)) between 1 and 200),
  sender_email text check (sender_email is null or (sender_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(sender_email) <= 320)),
  -- Which animal they say it is about, in their words. A staff member decides which resident that is; this is a hint.
  about text not null check (char_length(btrim(about)) between 1 and 200),
  note text check (note is null or char_length(note) <= 4000),
  -- Where the visitor was when they pressed it: the animal's public page, or the adoption list. A hint, never a grant.
  from_resident_id uuid references public.residents (id) on delete set null,
  -- THE STRETCH: the live contact whose email the sender's email matched, decided once as the row was written.
  matched_contact_id uuid references public.contacts (id) on delete set null,
  -- new: waiting to be vetted. quarantined: an email was given and matched no live contact. attached / declined: settled.
  state text not null default 'new' check (state in ('new', 'quarantined', 'attached', 'declined')),
  -- What it became. Set by the attach action, with the state, in the same statement.
  adoption_update_id uuid references public.adoption_updates (id) on delete set null,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 2000),
  -- Both or neither: a row is 'attached' exactly when it points at the update it became.
  constraint adoption_update_submissions_attached check ((state = 'attached') = (adoption_update_id is not null)),
  constraint adoption_update_submissions_reviewed check ((reviewed_at is null) = (reviewed_by is null))
);

create index if not exists adoption_update_submissions_open_idx
  on public.adoption_update_submissions (shelter_id, created_at desc) where state in ('new', 'quarantined');
create index if not exists adoption_update_submissions_created_idx
  on public.adoption_update_submissions (shelter_id, created_at desc);

comment on table public.adoption_update_submissions is
  'News sent by an adopter or fosterer through the anonymous form on the public adoption page, waiting for a staff member to vet it, attach it to an animal and approve it. Not part of any animal''s record until attached (0482).';
comment on column public.adoption_update_submissions.about is
  'Which animal the visitor says it is about, in their own words. A hint for the person vetting it; the resident is chosen by staff (0482).';
comment on column public.adoption_update_submissions.matched_contact_id is
  'The live contact whose email matched the sender''s, decided as the row was written. Null when no email was given, or when none matched - and then the state is quarantined (0482).';
comment on column public.adoption_update_submissions.state is
  'new = waiting to be vetted; quarantined = an email was given and matched no live contact; attached = it became the adoption_updates row named here; declined = a staff member refused it (0482).';

create table if not exists public.adoption_update_submission_files (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  submission_id uuid not null references public.adoption_update_submissions (id) on delete cascade,
  -- Uploaded ONCE to the shelter's own Drive, into a dated staging folder, and referenced from here. On attach the file
  -- is MOVED onto the resident and keeps this id, the upload-centre pattern (src/app/api/uploads/[id]/attach/route.ts).
  drive_file_id text not null,
  file_name text not null,
  mime_type text not null,
  uploaded_at timestamptz not null default now(),
  -- The attachments row it became, set by the attach action. No foreign key: attachments is reached through
  -- record_attachment() and a cascade from here must never reach the animal's record (0097's own reasoning).
  attachment_id uuid,
  attached_at timestamptz,
  constraint adoption_update_submission_files_attached check ((attachment_id is null) = (attached_at is null))
);

create unique index if not exists adoption_update_submission_files_file_idx
  on public.adoption_update_submission_files (shelter_id, drive_file_id);
create index if not exists adoption_update_submission_files_submission_idx
  on public.adoption_update_submission_files (submission_id);

comment on table public.adoption_update_submission_files is
  'The photos sent with one anonymous website update: the Drive file as uploaded to the staging folder, and the attachments row it became once a staff member attached the submission to an animal (0482).';

alter table public.adoption_update_submissions enable row level security;
alter table public.adoption_update_submission_files enable row level security;
revoke all on public.adoption_update_submissions from anon, authenticated, service_role;
revoke all on public.adoption_update_submission_files from anon, authenticated, service_role;
grant select, update on public.adoption_update_submissions to authenticated;
grant select, update on public.adoption_update_submission_files to authenticated;
grant all on public.adoption_update_submissions to service_role;
grant all on public.adoption_update_submission_files to service_role;

-- Vetting is the existing adoption-news activity, at edit: the same activity the adoption-update save asks, so the
-- inbox cannot offer a press the record itself would refuse. Insert is not granted to authenticated at all: a staff
-- member recording news they were told about uses the resident's own form, not this inbox.
drop policy if exists adoption_update_submissions_select on public.adoption_update_submissions;
create policy adoption_update_submissions_select on public.adoption_update_submissions for select to authenticated
  using ((select has_permission('resident.adoption_news', 'read')));
drop policy if exists adoption_update_submissions_update on public.adoption_update_submissions;
create policy adoption_update_submissions_update on public.adoption_update_submissions for update to authenticated
  using ((select has_permission('resident.adoption_news', 'edit')))
  with check ((select has_permission('resident.adoption_news', 'edit')));

drop policy if exists adoption_update_submission_files_select on public.adoption_update_submission_files;
create policy adoption_update_submission_files_select on public.adoption_update_submission_files for select to authenticated
  using ((select has_permission('resident.adoption_news', 'read')));
drop policy if exists adoption_update_submission_files_update on public.adoption_update_submission_files;
create policy adoption_update_submission_files_update on public.adoption_update_submission_files for update to authenticated
  using ((select has_permission('resident.adoption_news', 'edit')))
  with check ((select has_permission('resident.adoption_news', 'edit')));

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.adoption_update_submissions;
    create policy definer_all on public.adoption_update_submissions for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.adoption_update_submission_files;
    create policy definer_all on public.adoption_update_submission_files for all to rls_definer using (true) with check (true);
  end if;
end $$;

-- The per-shelter restrictive policies, as 0392 wrote them, for these two tables.
do $$
declare cmd text;
declare tbl text;
begin
  foreach tbl in array array['adoption_update_submissions', 'adoption_update_submission_files'] loop
    foreach cmd in array array['select','update','delete'] loop
      execute format('drop policy if exists %I on public.%I', 'shelter_scope_' || cmd, tbl);
      execute format(
        'create policy %I on public.%I as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
        'shelter_scope_' || cmd, tbl, cmd);
    end loop;
  end loop;
end $$;
