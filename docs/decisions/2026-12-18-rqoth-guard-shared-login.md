# #rqoth t7: a shared login is not changed from one shelter (2026-12-18)

**Gap (read, then proved on dev):** `userInActingShelter()` passed any login with a role at the acting shelter, even one that also holds a role elsewhere.
`deleteUser`, `issueTemporaryPassword`, `resetTwoStep` (and `allowTwoStepSetup`, which deletes untrusted factors) act on the one sign-in every shelter shares, so they reached the other shelter.
`archiveUser`, `restoreUser` and role changes are already scoped to the acting shelter's rows and were left alone.

**Fix:** `loginSharedWithOtherShelter()` in `src/app/admin/security/actions.ts` asks "does this login hold any user_roles row at a shelter other than this one" (no role name; an unreadable answer or no acting shelter counts as shared). The four actions refuse with `errors.sharedLogin` (en and th), which names no other shelter, as the request decision requires. The same fact is computed on the Security page (`sharedWithOtherShelter`) and the row menu does not draw Delete, Issue temporary password, Reset two-step or Allow two-step set-up for such a login. Removing the login's role at this shelter stays available.

**Proof:** driven on dev, two shelters (`test-shelter-2`): a login with a role at both shows `Edit name / Link a doctor record / Archive`; a login at one shelter still shows password and Delete. The refusal in each action is by code reading and the shared helper, not pressed (the buttons are gone).

**Found, not fixed:** none. No migration.
