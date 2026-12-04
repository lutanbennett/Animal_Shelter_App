-- consumer: none yet (the upload centre's app half, a later batch, reads and writes document_uploads; specification: docs/decisions/2026-12-04-upload-centre-schema.md)
-- #updct phase 1, schema half. ONE table: a file uploaded once to Drive and referenced, what the PERSON said it was, and (once a form
-- has saved) the record it became. Nothing here grants anything new: a row may be written only by a login whose own cards allow the
-- activity of the type it names, and there is no "upload centre" card (CLAUDE.md, hard-coded security).
-- Additive and re-runnable. To undo: drop table public.document_uploads; drop function public.upload_type_allowed(text).

-- The activity each type's own action asks (read from the actions, not from labels; see the decision file for each file and line).
create or replace function public.upload_type_allowed(p_type text, p_write boolean default true)
returns boolean
language sql stable security invoker set search_path = public
as $$
  select coalesce(case p_type
    when 'general_bill'        then (select has_permission('bills.general'))
    when 'utility_bill'        then (select has_permission('bills.utilities'))
    when 'maintenance_bill'    then (select has_permission('maintenance.bills'))
    when 'stock_receipt'       then (select has_permission('stock.delivery'))
    when 'blood_work'          then (select has_permission('medical.blood_tests'))
    when 'clinic_visit_report' then (select has_permission('medical.visits', case when p_write then 'edit' else 'read' end))
    when 'resident_photo'      then (select has_permission('photos.resident_add'))
    when 'shelter_photo'       then (select has_permission('photos.shelter_add'))
    else false end, false);
$$;
revoke all on function public.upload_type_allowed(text, boolean) from public, anon;
grant execute on function public.upload_type_allowed(text, boolean) to authenticated, service_role;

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

-- Read: a login that may use the type's form sees its own type's rows. Insert: the same, and only as itself.
drop policy if exists document_uploads_select on public.document_uploads;
create policy document_uploads_select on public.document_uploads for select to authenticated
  using ((select public.upload_type_allowed(chosen_type, false)));
drop policy if exists document_uploads_insert on public.document_uploads;
create policy document_uploads_insert on public.document_uploads for insert to authenticated
  with check (uploaded_by = auth.uid() and (select public.upload_type_allowed(chosen_type)));
drop policy if exists document_uploads_update on public.document_uploads;
create policy document_uploads_update on public.document_uploads for update to authenticated
  using ((select public.upload_type_allowed(chosen_type)))
  with check ((select public.upload_type_allowed(chosen_type)));
-- No delete policy: a wrong upload is DISCARDED (discarded_at), so the record of the mistake survives.

-- Same shelter scoping every shelter table carries (0392).
drop policy if exists shelter_scope_select on public.document_uploads;
create policy shelter_scope_select on public.document_uploads as restrictive for select to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_update on public.document_uploads;
create policy shelter_scope_update on public.document_uploads as restrictive for update to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());
drop policy if exists shelter_scope_delete on public.document_uploads;
create policy shelter_scope_delete on public.document_uploads as restrictive for delete to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id());

revoke all on public.document_uploads from anon, authenticated, service_role;
grant select, insert, update on public.document_uploads to authenticated;
grant all on public.document_uploads to service_role;
