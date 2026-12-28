# A doctor's login is unique per shelter (`#vtmod` t3, `0651`)

`doctors_user_id_key` (one doctor per login in the whole system) is replaced by `doctors_shelter_user_id_key` on
`(shelter_id, user_id)`. `doctors.shelter_id` is not null, so there is no gap. Who may link a login is unchanged.

**Readers checked, none needed a code change** (dev catalogue, all 651 files applied, and `src/`):

- `linkDoctor`, `createDoctorForLogin`, `unlinkDoctor` and the Security page already filter by the acting shelter.
- The clinic's doctors page and actions read by doctor id, or only ask whether a login is set.
- `merge_doctors` reads the two rows the caller names, under the per-shelter select policy, and moves a login between them.
- The `doctor_clinics` write policies and `doctors_guard_login` ask only whether a login is set.
- The older functions that asked `user_id = auth.uid()` were removed in `0264`. UAT refresh nulls the column.

Proved by `supabase/harness/0651_doctor_login_per_shelter_harness.sql` (index rules only, not anon scoping).

**Found, not fixed:** `scripts/check-doctor-multi-clinic.mjs` fails on its first fixture (`relation "clinics" does not
exist`): clinics now live in `suppliers`. It was broken before this change.

**Also answers one third of `#unqsh` t2:** the doctor login is per shelter.
