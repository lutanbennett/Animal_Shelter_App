# Intake form and feeding list for an animal with no size or diet (#intkb t2, t3)

Lutan, 2026-12-24: *"ok they can be blank, if size is not set the calculation should be their diet based on medium size, that gives us the average"*. The database half is `0634` (#2767); this is the app half.

- **Form:** size and starting diet are optional. A blank size says on the form it is fed as medium. `actions.ts` no longer refuses either and passes null to `record_intake()`.
- **Resident page:** the existing "Size not set" line is now a link to Edit resident, drawn only for a login holding `resident.record` (the activity Edit resident asks, `canEditResident`). The Diet section says "No diet set" when nothing is running; its Add a diet button was already gated by `medical.diet`.
- **Feeding list = `/medical/diets` (Feed Special Diets).** It lists non-standard diets only, so a standard-diet animal is not there by design. A new group at the top, "No diet set", lists every animal not Deceased or Adopted with no running diet row, linking to its page. It reads `resident_list_view` (id column `resident_id`; the view has no photo column, so no photo is drawn) a page at a time, because the API stops at 1000 rows.
- **Forecast:** unchanged. The database already reads a null size as medium (see the #2767 decision). An animal with no diet row is in no forecast: inventing a diet would invent food that is not being bought. It is shown on the feeding list instead so it is not missed.
- **Limits:** the no-diet group is not split by zone, and it lists animals in hospital or fostered too, since they all lack a diet.
