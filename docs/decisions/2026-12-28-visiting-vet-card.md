# The visiting vet card: how it is built (`#vtmod` t4)

Built on Lutan's answers in `2026-12-27-vet-module-design.md`. Migration `0652`.

- **One activity, `vet.patients` (Read), on one card, `visiting_vet`, which includes nothing.** Including `view_residents` or
  `view_medical` would open the whole shelter. The card's description says not to give a visiting vet those as well.
- **"Which animals" is a database rule, not a setting:** a `scheduled` or `completed`, unarchived visit at a clinic the login's
  doctor works at now (`doctor_clinics.active`), in the shelter being served, and not deceased. A cancelled visit does not count;
  an adopted animal does.
- **No new policy on `residents` or the medical tables.** Row rules cannot hide columns, so a vet reads only through
  `vet_patients()` and `vet_patient_history()`, which select the permitted columns. No cost, stock, bill, contact or placement
  column is in either. The medical tables themselves stay closed to the card.
- **One new table policy:** a permissive `SELECT` on `attachments`, so the existing file routes open a patient's medical photos,
  visit reports (`purpose = 'report'` only), procedure and blood test files, and profile photo. Procedure and blood test files are
  the same set the medical cards already show as medical documents.
- **"Only Admin changes which clinic a doctor with a login works at" needed no change.** `doctor_clinics` insert, update and delete
  already refuse a doctor with a login to everyone but Admin (`0182`), and linking the login is Admin only (`doctors_guard_login`).
  No new card was needed. One residue: that policy's "has a login" test reads `doctors` as the caller, so it relies on whoever holds
  `clinics.doctors` also holding `clinics.list`. The only card that grants the first (`contacts`) grants both.
- **A small per-shelter screen, `/vet`, came with the card** so it does something when held: the list, and one animal's page, look
  only. The cross-shelter list with flags, search and filters is t5 and replaces or extends it.
- **The `two-language` baseline was re-recorded** for `residents.thai_name`, which is a second name rather than a translation.
- **The migration was edited once after it was first applied to dev and before merge** (type labels added to the history), then
  re-run there; it is re-runnable and dev matches the file.

Proof: `supabase/harness/visiting_vet.sql`.
