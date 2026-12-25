# Report explorer: vaccinations as the tenth subject (#xprpt t5)

**Step zero.** The brief offered "residents' medications". That is already a subject: Lutan chose "medications" on 2026-12-25 and it shipped as **prescriptions** (`2026-12-25-explorer-prescriptions.md`, migration 0633); medication stock has no date to chart. So a different uncovered subject was taken: **vaccinations** (`immunization_records`), the other medicine given to a resident.

Migration `0640` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0639).

**Approved list** (one row per vaccination):
- Activity asked first: `medical.immunizations` (read), 42501 naming it. It is what `immunization_records_select_perm` asks (0264). No new card.
- Metric: `vaccinations` (count), bucketed on `date_administered`.
- Dimensions and filters: `vaccine` (type name), `species`, `requirement` (Mandatory or Optional, from the type's flag). Anything else raises 22023.
- Vaccine names are read through `picker_immunization_types` (0155), which asks the same card; the base type table is not readable by that card alone (found when the first harness run put every row under "Optional").
- Soft-deleted rows (`archived_at`, 0124) stay out. Notes, batch number and who gave it are never selected.
- Drawer rows link to `/residents/<id>/immunizations`, only for a login that can open residents.

Proof: `supabase/harness/report_explorer_vaccinations.sql` (rolled back; proves nothing about anon). #xprpt t5 stays open.
