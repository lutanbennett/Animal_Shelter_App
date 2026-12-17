-- consumer: none
--
-- #rxcap t4: what capturing a prescription from a visit's paperwork has to keep
-- (docs/decisions/2026-12-17-prescription-capture-schema.md). Additive: every column is nullable, nothing is back-filled,
-- no policy changes (the table policies on prescriptions and medication are not column-specific). Re-runnable.

alter table public.prescriptions add column if not exists source_attachment_id uuid references public.attachments (id) on delete set null;
alter table public.prescriptions add column if not exists source_sentence text;
alter table public.prescriptions add column if not exists values_as_read jsonb;
alter table public.prescriptions add column if not exists owner_supplied boolean;

alter table public.prescriptions drop constraint if exists prescriptions_values_as_read_object;
alter table public.prescriptions add constraint prescriptions_values_as_read_object
  check (values_as_read is null or jsonb_typeof(values_as_read) = 'object');

create index if not exists prescriptions_source_attachment_idx on public.prescriptions (source_attachment_id)
  where source_attachment_id is not null;

comment on column public.prescriptions.source_attachment_id is
  'The document this was taken from: an attachments row (a clinic visit''s report). Cleared if the attachment is deleted.';
comment on column public.prescriptions.source_sentence is 'The words read off that document, verbatim.';
comment on column public.prescriptions.values_as_read is
  'What was read, kept beside the saved columns and never changed by a later edit. Null when nothing was read by a machine.';
comment on column public.prescriptions.owner_supplied is
  'True when the owner supplies the drug, so the shelter has no stock arrival for it. Null means no.';

-- Strength: how much active ingredient is in ONE dose_unit (400 mg in one tablet; 50 mg in one ml).
alter table public.medication add column if not exists strength_value numeric;
alter table public.medication add column if not exists strength_unit text;

alter table public.medication drop constraint if exists medication_strength_shape;
alter table public.medication add constraint medication_strength_shape check (
  (strength_value is null and strength_unit is null)
  or (strength_value is not null and strength_unit is not null and strength_value > 0 and strength_unit in ('mcg', 'mg', 'g', 'IU'))
);

comment on column public.medication.strength_value is 'Active ingredient in one dose_unit, in strength_unit. Null when not recorded.';
comment on column public.medication.strength_unit is 'mcg, mg, g or IU. Set together with strength_value.';

-- A form that picks a medicine reads picker_medications, not the table (0151), so the strength has to be on it for the
-- mg/kg sum. Two columns appended; same rows, same audience.
create or replace view public.picker_medications as
select m.id,
       m.name,
       m.dose_unit,
       m.name_th,
       private.labels_keep(jsonb_build_object('name', m.labels -> 'name')) as labels,
       m.strength_value,
       m.strength_unit
  from public.medication m
 where (select has_permission('stock.medications', 'read'))
    or (select has_permission('medical.prescriptions', 'read'));

alter view public.picker_medications owner to rls_definer;
grant select on public.picker_medications to authenticated, service_role;

notify pgrst, 'reload schema';
