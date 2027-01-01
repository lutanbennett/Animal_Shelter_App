# One date rule replaces the deceased lock (#dclck t3)

Lutan, 2027-01-01: allow every update on a deceased animal's record, with one rule: a dated entry must be on or before the date of death; bills are the exception.

## Where the lock was (read before changing it)
- Database: `enforce_deceased_lock()` (`0026:162`, latest `0653`), triggers on residents (`0026:247`), placement_history (`:255`), clinic_visits (`:259`), prescriptions (`:263`), immunization_records (`:267`), weight (`:271`), procedures (`:275`), blood_tests (`:279`), resident_diets (`0051:203`); `enforce_deceased_lock_attachment()` (`0026:283`, latest `0682`); `blood_test_values_guard()` (`0657:48`, delete); `set_resident_microchip()` (`0264`).
- Screens: `ResidentHub.tsx` medicalActions/bookVisitActions; `[section]/page.tsx` canArchive and microchip; the sections weight, prescriptions, diet, immunizations, procedures, blood-tests, clinic-visits, housing; `ProcedureList`/`BloodTestList` readOnly; `clinic-visits/[id]` and its edit (notes only); the new/edit pages for prescriptions, procedures, diets, weight; `residents/[id]/edit` (bio only); booking and immunisation pickers; upload routes for visit reports and procedure files; `medical/triage/[id]` resident list.

## Choices
- **Only the dates being written are checked** (new row, row re-pointed at the animal, or a changed date), so an old row with a later date can still have its notes corrected.
- **Placements:** any new one is refused. A back-dated move would become the current place and undo the death by accident; `close_prior_placement()` ending the death row is how that is caught.
- **Death recording** refuses when entries are dated after the death (completed visits, weights, procedures, blood tests, immunisations, prescriptions and diets that had started, microchip, photo date taken) and names them. Scheduled visits and later-dated prescriptions are left to the existing cascade, which cancels and ends them.
- **A cancelled visit** is not an event: its date is not checked until it is brought back.
- **The add-a-note and correct-result controls** (`0320`) are removed: the normal edit controls do the same job.
- **Not changed:** feeding, medication and forecast lists already leave deceased animals out by status, so a late open-ended diet or prescription does not put one back on them; it shows in the past diets. The ward quick-weigh page, medical photo upload (today's date) and assistant stay closed to them.

## Found, not fixed
- Adding a weight or other entry to a dead animal does not refresh its Drive archive PDF; the banner's "Refresh archive" does.
