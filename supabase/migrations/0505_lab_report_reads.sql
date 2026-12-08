-- consumer: scripts/upload-blood-work.mjs
--
-- #kbase: a lab report read by the system leaves its words behind, not only its numbers. docs/decisions/2026-12-09-lab-report-text-kept.md.
--   lab_report_reads         one row per read of a report: the text the model read, the fields it took from it, and the fields that were
--                            saved after any person's correction. Written once; there is no update path.
--   lab_report_read_changes  one row per field of a loaded read: what was read, what was saved, whether they differ.
-- NOT SEARCHABLE, on purpose: no text index, no embedding, and nothing may feed read_text into a search index until Google's Workspace AI
-- Addendum has been read (docs/decisions/2026-12-08-drive-ai-terms-rules.md, rule 1). Not audited, so the text is not copied into audit_log.
-- Grants nothing new: both policies ask the card activity that blood_tests' own policies ask.
-- Additive and re-runnable. To undo, in a new file: drop view lab_report_read_changes; drop table lab_report_reads.

create table if not exists public.lab_report_reads (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null default public.current_shelter_id() references public.shelters (id),
  read_by uuid not null default auth.uid() references auth.users (id),
  read_at timestamptz not null default now(),
  model text not null check (btrim(model) <> ''),
  -- The report that was read, and (once loaded) the file attached to its blood tests: attachments.drive_file_id.
  file_drive_id text not null,
  file_name text not null,
  attached_drive_file_id text,
  resident_id uuid references public.residents (id) on delete set null,
  outcome text not null check (outcome in ('loaded', 'parked')),
  read_text text not null check (btrim(read_text) <> ''),
  -- Both flat {"field": "value"}: resident, date, clinic, "test:<type>". read_fields is never rewritten with a correction.
  read_fields jsonb not null check (jsonb_typeof(read_fields) = 'object'),
  saved_fields jsonb check (saved_fields is null or jsonb_typeof(saved_fields) = 'object'),
  check ((outcome = 'loaded') = (saved_fields is not null))
);

create index if not exists lab_report_reads_shelter_idx on public.lab_report_reads (shelter_id, read_at);

alter table public.lab_report_reads enable row level security;
revoke all on public.lab_report_reads from anon, authenticated, service_role;
grant select, insert on public.lab_report_reads to authenticated;
grant all on public.lab_report_reads to service_role;

drop policy if exists lab_report_reads_select_perm on public.lab_report_reads;
create policy lab_report_reads_select_perm on public.lab_report_reads for select to authenticated
  using ((select has_permission('medical.blood_tests', 'read')));

drop policy if exists lab_report_reads_insert_perm on public.lab_report_reads;
create policy lab_report_reads_insert_perm on public.lab_report_reads for insert to authenticated
  with check (read_by = auth.uid() and shelter_id = public.current_shelter_id() and (select has_permission('medical.blood_tests')));

-- The per-shelter restrictive policies, as 0392 wrote them, for this table only.
do $$
declare cmd text;
begin
  foreach cmd in array array['select','update','delete'] loop
    execute format('drop policy if exists %I on public.lab_report_reads', 'shelter_scope_' || cmd);
    execute format(
      'create policy %I on public.lab_report_reads as restrictive for %s to anon, authenticated using (public.is_trusted_caller() or shelter_id = public.current_shelter_id())',
      'shelter_scope_' || cmd, cmd);
  end loop;
end $$;

-- definer_all, the convention 0375 set for every RLS table (rls_definer is a NOLOGIN owner role, not a login).
drop policy if exists definer_all on public.lab_report_reads;
create policy definer_all on public.lab_report_reads for all to rls_definer using (true) with check (true);

-- security_invoker: the caller's own policies on lab_report_reads decide which rows they see.
drop view if exists public.lab_report_read_changes;
create view public.lab_report_read_changes
with (security_invoker = on)
as
select r.id as read_id, r.shelter_id, r.read_at, r.model, k.field,
       r.read_fields ->> k.field as read_value,
       r.saved_fields ->> k.field as saved_value,
       (r.read_fields ->> k.field) is distinct from (r.saved_fields ->> k.field) as changed
from public.lab_report_reads r
cross join lateral (
  select jsonb_object_keys(r.read_fields) as field
  union
  select jsonb_object_keys(r.saved_fields)
) k
where r.saved_fields is not null;

revoke all on public.lab_report_read_changes from anon, authenticated, service_role;
grant select on public.lab_report_read_changes to authenticated, service_role;

notify pgrst, 'reload schema';
