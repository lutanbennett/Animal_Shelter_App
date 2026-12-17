# Prescription capture: the columns (#rxcap t4, migration 0559)

2026-12-17. Schema half of `2026-12-16-prescription-capture-shape.md`. All columns nullable; nothing back-filled; no app code reads them.

## Columns

| Column | Shape | Why |
|---|---|---|
| `prescriptions.source_attachment_id` | `uuid` → `attachments(id)`, `on delete set null` | A visit's report is an `attachments` row: `owner_type = 'clinic_visit'`, `purpose = 'report'`, `owner_id` = the visit (0220; written by the app's report upload and by `scripts/load-visit-docs.mjs`). The bytes are in Drive (`drive_file_id`). Deleting the attachment clears the link and keeps the prescription. |
| `prescriptions.source_sentence` | `text` | The line as written, for the person checking it. |
| `prescriptions.values_as_read` | `jsonb`, object only | What the reading saw, beside the saved columns. A later edit changes the columns, not this, so typed and read stay distinguishable and a re-read cannot quietly overwrite a person's figure. `jsonb` because a written dose ("1.6 mg/kg", "q12h") does not fit the saved columns' types. |
| `prescriptions.owner_supplied` | `boolean`, null = no | An owner-supplied drug has no stock arrival. |
| `medication.strength_value`, `strength_unit` | `numeric > 0` and `mcg`/`mg`/`g`/`IU`, both or neither | Amount of active ingredient in **one `dose_unit`** (400 mg per tablet, 50 mg per ml). |

**Strength was not back-filled from names.** A number inside a name does not say what it is per (a ml of suspension, a tablet), and a
wrong strength becomes a wrong proposed dose. A person enters it.

`picker_medications` (the price-free list the prescription form reads, 0151) gains the two strength columns; same rows, same audience.
`medication_list_medications` is unchanged.

**No policy changes.** The `prescriptions` and `medication` policies are per row and table-wide, so they cover the new columns:
`supabase/harness/prescription_capture_columns.sql` writes and reads them as a login holding only `medical.prescriptions`.

## What t5 (the form, no model) is briefed from

- The form writes `source_attachment_id` (the report it was opened from) and `owner_supplied`, plus the ordinary columns.
- The form **does not write** `source_sentence` or `values_as_read` when a person types. Those are the reading's (t6).
- mg/kg: `dose_quantity = (mg per kg × latest weight in kg) ÷ strength` in the same mass unit, proposed with the weight and its date, then
  adjusted by the person. Read `strength_value`/`strength_unit` from `picker_medications`. No weight or no strength: ask. `IU` doses only
  match `IU` strengths.
- The medicine add/edit form needs the strength pair; it writes `medication`, so it is gated on `stock.medications`.
- The database does **not** check that the attachment is a report on a visit of this resident, or of this shelter (`clinic_visit_id` on the
  same table is equally unchecked). The action must read the attachment through the user's session and check it.
- "Already recorded" and Replace use existing columns only.

## What the reading (t6) writes

`source_attachment_id`, `source_sentence`, `values_as_read` (suggested keys: `medication`, `dose`, `frequency`, `duration`, the written
words; add keys freely), and the ordinary columns through the same form. It never rewrites `values_as_read` on a saved row.

## Left to do

The mark does nothing by itself. `medication_forecast()` (0284) still counts an owner-supplied course against stock: task **t8**. The
exception report that leaves them out is t7.
