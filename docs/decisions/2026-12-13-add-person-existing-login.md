# Add person attaches an existing login; the retired-role fallback is scoped to the shelter

2026-12-14, `claude/add-person-existing-login`. Closes #acreq t3 (the last open task of #acreq) and #rmxrl t1.

## #acreq t3: Add person, for an address that already has a login

**The rule (Lutan):** *"a person needs to have discrete permissions per shelter and can hold more than one shelter access."*
Since 0443 the database allows it (one main role per login PER SHELTER), but a shelter's own Admin had no way in: the login
could not appear as an access request (`listUsersOfShelter` leaves out a login holding a role elsewhere) and *Add person*
refused the address (`createUser` returned `emailTaken` on GoTrue's `email_exists`).

**What it does now.** On `email_exists`, `createUser` hands over to `attachExistingLogin()` in
`src/app/admin/security/actions.ts`:

1. Finds the login by address (`listAllUsers`, the same paged read the Security page already makes; case-insensitive).
2. If the login already has **any** `user_roles` row in **this** shelter, live or archived, it refuses with
   `alreadyHere`: that person is already in this shelter's list, where the role is changed or the login restored. It does
   **not** re-role, unlike the platform console's `product_admin_access_add`: on the shelter's own screen the row is right
   there, and re-roling through a form meant for adding would be a quiet second way to change a role.
3. Otherwise inserts one **main** row for this shelter (`is_main = true`, `granted_by` = the Admin who pressed). A race
   with a second press (unique index 0443, `23505`) is reported as `alreadyHere`.
4. Calls `openSetupForNewAdmin`, exactly as `approveAccessRequest` does for the same kind of login: an Admin role opens the
   first authenticator set-up window. Nothing new; for #grwin's record, this path behaves like the approve path.
5. Answers `attachedExisting`: *"… already had a login, so they now have access here as … No new password: they sign in as they do now."*
   `temporaryPassword` is `null`, and the form shows no password notice.

**What it leaves alone, on purpose.** The login's password, name and authenticator: it is the same person's login at
another shelter, and a name typed on this form is ignored rather than overwriting theirs. Nothing about any other
shelter is read out, not a count and not a name (settled by default, #acreq t3; the platform console's count, 0444, stays
on the console).

**Decisions the task carried, applied as given:**

- **No confirmation step.** Lutan, 2026-12-13: *"No just allow it, the risks are low…"*. His chain relies on the stranger
  never being told; **nothing is sent** for a role grant (2026-09-28). If notification mail is ever added, revisit this.
- **Same control, same gate.** The *Add person* button and form are unchanged and the action's check is unchanged
  (`refuseUnlessAdmin`: Admin plus the second step). No new control was added.

**The two things the task said to watch:**

- **A login archived or disabled elsewhere.** Archiving is per shelter (`user_roles.archived_at`, scoped since 0443), so a
  login archived at another shelter is given a live row here and stays archived there: each shelter's access is its own.
  The app disables nobody at the auth level (no `banned_until` anywhere in `src/` or the migrations), so there is no
  disabled state to honour. A login archived **here** is refused and pointed at its row, where Restore is.
- **0423's keep-an-admin rule.** `user_roles_keep_an_admin` fires on UPDATE and DELETE of a row whose own role is Admin.
  This path only ever INSERTS a new row in a shelter where the login had none, so no shelter can lose an Admin through it.

**The console path, exercised first (deliverable 3).** `supabase/harness/0443_one_main_per_shelter.sql` step (7) calls
`product_admin_access_add` as a product administrator at `aal2`: it adds a login holding a main role in another shelter,
and a second call in the same shelter re-roles rather than adding a second main row. Run on dev 2026-12-14: `HARNESS OK 0443`.
So it behaves as its comment says. No RPC was needed for the shelter's own path: the service-role action is already the
enforcement point for every write on this page (its header comment), so **no migration**.

## #rmxrl t1: the retired-role fallback

`removeExtraRole` looked a role up by key **across every shelter** when `givableRole()` returned nothing. Roles are per
shelter, so two shelters holding the same key made `maybeSingle()` error (lookup fails), and a key held by exactly one
**other** shelter returned that shelter's role id, which the delete then used. It now adds `.eq("shelter_id", actingShelterId())`
and refuses (`invalidRole`) when there is no acting shelter. **The fallback is kept.**

Honest limit of the proof: `givableRole()` today has no live filter, so from the page the fallback is reached only for a
key this shelter does not hold, which the page never offers. The cross-shelter fault was therefore reachable by a
hand-made call, not by a press. Measured on dev with two shelters both holding `zz_rmxrl_cover`: the old lookup returned
2 rows (error), the new one 1; for a key held only by test-shelter-2, the old lookup returned 1 row (that shelter's), the
new one asked from lanna returns 0.

**Every roles lookup in `actions.ts`:**

- `givableRole()`: `roles` by key, **scoped** to the acting shelter (unchanged).
- `removeExtraRole` fallback: `roles` by key, **now scoped** (this change).

The other reads in the file are of `user_roles`; the ones that act are scoped by shelter or by a shelter-scoped role id.
`dismissAccessRequest`'s "holds any role anywhere" read is deliberately unscoped (that is what an access request is) and
now uses `limit(1)`, because a login holding rows at two shelters made `maybeSingle()` error into "something went wrong".

## Proof (dev, two shelters, driven with playwright-core)

Dev server started with `DEV_SHELTER_ID` = test-shelter-2; signed in as that shelter's Admin at aal2.

- **t3:** a disposable login holding a main role at lanna was added by email on test-shelter-2's Security page. Message:
  the `attachedExisting` text; no password notice. Read back with the service role: a main row at lanna (untouched) and a
  main row at test-shelter-2 (`granted_by` set). A second add of the same address answered `alreadyHere` and wrote nothing.
- **rmxrl:** a disposable login with main + cover roles (same key `zz_rmxrl_cover`) at both shelters; the cover was
  removed on test-shelter-2's page through its confirm dialog. Read back: test-shelter-2's cover row gone, lanna's cover row
  still there.
- All proof logins and roles were deleted afterwards (read back: 0 roles, 0 logins). `lutan.bennett3` and production were
  not touched.
