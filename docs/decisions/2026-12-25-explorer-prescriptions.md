# Report explorer: prescriptions as the seventh subject (#xprpt t5)

Lutan chose "medications" on 2026-12-25. **Chosen reading: prescriptions (what was given, to whom, when), not medication stock.** Stock (`medication`, 0043/0129) holds a name, a unit and a count with no date a chart can bucket on, so it cannot carry three dimensions; `prescriptions` has `start_date`, a medication, a resident and an end date.

Migration `0633` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0631).

**The approved list for `prescriptions`** (one row per prescription):
- Activity asked first: `medical.prescriptions` (read), 42501 naming it. It is what the `prescriptions_select_perm` policy asks (0264) and what the resident Prescriptions tab asks. No new card.
- Metric: `prescriptions` (count).
- Dimensions and filter fields: `medication` (`medication.name`), `species` (`residents.species`), `status` (Current if it has no end date or ends today or later, else Ended).
- Bucketed on `prescriptions.start_date`. Anything else raises 22023.
- Soft-deleted rows (`archived_at is not null`, 0124) stay out. Notes, dose text and the capture columns are never selected; the drawer label is the animal's name and the medication only.
- Drawer rows link to `/residents/<id>/prescriptions`, only for a login that can open residents.
- Medical photo exclusions (0101, 0103) are untouched: no file or photo is read.

Proof: `supabase/harness/report_explorer_prescriptions.sql` (rolled back; proves nothing about anon).
