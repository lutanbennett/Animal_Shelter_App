# CR-48, CR-42, CR-34: cover date, doctor links, action origins (#crshd t17, t16, t11)

**CR-48.** PR #2782 already gave the cover end-date pattern its backslashes. This PR moves `parseCoverEnd` onto the shared `isIsoDate()`
(`src/lib/placements/dates.ts`), so there is one date check. `parseCoverEnd` is in a `"use server"` file and cannot be exported for a test;
`isIsoDate` is covered where it lives.

**CR-42.** `linkDoctor`, `createDoctorForLogin` and `unlinkDoctor` now take the acting shelter from `actingShelterId()`, build the client with
`createAdminClient({ shelterId })` (so the `shelter_id` default is stamped: the create button could not succeed before) and filter every
`doctors` and `suppliers` read and write by `shelter_id`. The doctor row is inserted with `shelter_id`. `doctor_clinics` gets its shelter from the header default.
*Open question, answered:* the schema still allows one login to be one doctor in ONE shelter only: `doctors.user_id` is unique across the
table (0125, `vet_doctors_user_id_key`). The actions no longer unlink a doctor at another shelter, but a second link for the same login
elsewhere would fail on that index. **Found, not fixed (no migration this batch, planner to file):** make the index `(shelter_id, user_id)` if a person may be a doctor at two shelters.

**CR-34, option (a).** `serverActions.allowedOrigins` is baked at build and cannot be per-shelter, so `src/proxy.ts` now refuses a Server Action POST
(`next-action` header) whose Origin hostname is not the host the request arrived on (`www.` and the bare name count as one):
`src/lib/auth/action-origin.ts`, tested in `action-origin.test.mjs`. The wildcard stays so a new shelter works without a deploy; it no longer lets one shelter's host drive another's actions.
Upload routes were already stricter (`refuseCrossSite`).
