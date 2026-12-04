-- consumer: none yet (the upload centre's app half, a later batch, reads and writes document_uploads; specification: docs/decisions/2026-12-04-upload-centre-schema.md)
-- #updct phase 1, schema half. ONE table: a file uploaded once to Drive and referenced, what the PERSON said it was, and (once a form
-- has saved) the record it became. Nothing here grants anything new: 0480 lets a login write a row only if its own cards allow the
-- activity of the type it names, and there is no "upload centre" card (CLAUDE.md, hard-coded security).
-- Additive and re-runnable. To undo: drop table public.document_uploads.

create table if not exists public.document_uploads (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  uploaded_by uuid not null default auth.uid() references auth.users (id),
  uploaded_at timestamptz not null default now(),
  -- The file, uploaded ONCE to the shelter's own Drive and referenced from here (never posted again with the form).
  drive_file_id text not null,
  file_name text not null,
  mime_type text not null,
  -- What the PERSON chose. The only baseline a model's guesses can ever be judged against. Never overwritten by a model.
  chosen_type text not null check (chosen_type in ('general_bill','utility_bill','maintenance_bill','stock_receipt','blood_work','clinic_visit_report','resident_photo','shelter_photo')),
  -- The seam. Null in phase 1. A model writes the type it guessed and how sure it was; the person's choice stays in chosen_type.
  suggested_type text check (suggested_type is null or suggested_type in ('general_bill','utility_bill','maintenance_bill','stock_receipt','blood_work','clinic_visit_report','resident_photo','shelter_photo')),
  suggestion_confidence numeric(4,3) check (suggestion_confidence is null or (suggestion_confidence >= 0 and suggestion_confidence <= 1)),
  suggested_by text,
  -- Where it was pressed from, so the resident is known for free (null from a neutral screen). Never inferred from the document.
  resident_id uuid references public.residents (id),
  -- What it became: set by the activity's own action once that action has saved.
  record_kind text,
  record_id uuid,
  recorded_at timestamptz,
  discarded_at timestamptz,
  check ((record_kind is null) = (record_id is null)),
  check (suggested_type is null or suggested_by is not null)
);

create unique index if not exists document_uploads_record_idx on public.document_uploads (record_kind, record_id) where record_id is not null;
create unique index if not exists document_uploads_file_idx on public.document_uploads (shelter_id, drive_file_id);
create index if not exists document_uploads_open_idx on public.document_uploads (shelter_id, uploaded_at) where record_id is null and discarded_at is null;

alter table public.document_uploads enable row level security;

-- The policies are in 0480 (they name has_permission() per type, which CI reads as text). Until it runs the table is closed: RLS is on and nothing is granted by a policy.

revoke all on public.document_uploads from anon, authenticated, service_role;
grant select, insert, update on public.document_uploads to authenticated;
grant all on public.document_uploads to service_role;

-- definer_all, the convention 0375 set for every RLS table (rls_definer is a NOLOGIN owner role, not a login).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.document_uploads;
    create policy definer_all on public.document_uploads for all to rls_definer using (true) with check (true);
  end if;
end $$;
