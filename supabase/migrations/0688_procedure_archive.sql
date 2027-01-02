-- consumer: src/lib/medical-archive/kinds.ts, src/app/residents/[id]/[section]/sections/procedures.tsx
-- #pgfx4 t5. A logged procedure can be archived like a prescription (0124): kept, but out of the resident's list,
-- with an optional reason, and restored by clearing all three columns together. The archive and restore are ordinary
-- UPDATEs under procedures_update_perm (has_permission('medical.procedures'), 0264); the app offers them to
-- medical.archive, exactly as for the four kinds of 0124. No policy or function changes here.
-- Additive and re-runnable. To undo: drop the constraint and the three columns.

alter table public.procedures add column if not exists archived_at timestamptz;
alter table public.procedures add column if not exists archived_by uuid references auth.users (id) on delete set null;
alter table public.procedures add column if not exists archive_reason text;

comment on column public.procedures.archived_at is
  'Set when the procedure is archived (the app''s delete): kept, but out of the resident''s lists. Clear it, with archived_by and archive_reason, to restore.';
comment on column public.procedures.archived_by is 'The login that archived the row. Null when not archived, or when that login has since been deleted.';
comment on column public.procedures.archive_reason is 'Optional reason given when archiving. Null when not archived.';

alter table public.procedures drop constraint if exists procedures_archive_fields_consistent;
alter table public.procedures add constraint procedures_archive_fields_consistent
  check (archived_at is not null or (archived_by is null and archive_reason is null));
