# A clinic visit on or before the day of death can be recorded (0603)

**Lutan, 2026-12-21 (#blimp t53):** *"(a) yes, only when the visit date is on or before the death"*, confirmed 2026-12-22 with the case that an animal goes to the vet and dies the same day.

- **Where the lock lives:** `enforce_deceased_lock()` on `clinic_visits_deceased_lock`, last defined by `0320`. `0603` restates it with one new branch.
- **Scope, and nothing wider:** INSERT on `clinic_visits` only, when the visit's day (shelter time zone) is on or before the day the open Deceased placement began. After the death is still refused; every other record type is still refused; an UPDATE that is not cost/notes is still refused, so a visit's date cannot be moved past the death.
- No role is named and the function is not security definer.
- The bills loader now refuses only `afterDeath`; `residentDeceasedRecordLocked` is gone.
- Proof: `supabase/harness/0603_visit_on_or_before_death_harness.sql`, `scripts/bills-visits.test.mjs`.
