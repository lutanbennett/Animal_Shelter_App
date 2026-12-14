# Granting Admin to an existing login: the set-up window, read from the one rule (#grwin t1, t2)

**Date:** 2026-12-14. **Branch:** `claude/grant-opens-window`.

## What step zero found: most of the reported gap was already closed

`#grwin` said `approveAccessRequest`, `updateUserRole` and `addExtraRole` "contain no reference to the window, to
`app_metadata` or to `is_admin` at all". That was a reading of the three function bodies, and it missed the helper they
call. **Measured in `src/app/admin/security/actions.ts` and git history:**

- `approveAccessRequest` and `updateUserRole` have called `openSetupForNewAdmin(userId, role)` since `af98a1438`
  (2026-10-01, the same commit that wrote the first-authenticator rule), and `attachExistingLogin` (Add person with an
  address that already has a login) since #2371. Each of them already opened the window on an Admin grant.
- `addExtraRole` **cannot grant Admin at all**: the *Add a role* picker leaves out every role with `isAdmin`, the action
  refuses one (`extraRoleNotAdmin`), and a trigger refuses one again. So it has no window to open, and none was added.

This was established by reading the code and its history, not by driving the old code. The proof below drives the new.

## What was genuinely wrong, and is now fixed

1. **The condition was written twice.** `openSetupForNewAdmin` asked `role.isAdmin` itself instead of the shared rule
   `createUser` uses. It now asks `appMetadataAfterGrant()` in `src/lib/auth/setup-window.ts`, which is built on
   `grantSetupWindow()` and `newLoginSetupWindow()`. Whether a role needs a window is answered in one place, from
   `roles.is_admin`, never from a key.
2. **An already-enrolled login got a fresh window.** Re-granting Admin to someone who already had a trusted authenticator
   reopened set-up for three days, which is a small hole for no gain. It now opens nothing for them.
3. **The write replaced instead of merged.** It sent `app_metadata: { two_step_setup_until }` alone. It now sends the
   login's existing `app_metadata` with the window merged in, so nothing else moves, and an approved factor
   (`two_step_factor`) is never cleared. `resetTwoStep` and *Allow set-up* stay the only things that clear one.

## How "already enrolled" is read: the same way *Allow set-up* reads it

`trustedTotpFactors(user).length > 0` (`src/lib/auth/two-step.ts`). That is a verified TOTP factor that is either the
approved one or one from before the rule. It is exactly what `allowTwoStepSetup` refuses on (`alreadyHasTwoStep`), so a
grant and the explicit press cannot disagree about who is enrolled. A login holding only an unapproved verified factor
(one enrolled around the app) counts as **not** enrolled, as it does for *Allow set-up*, and gets the window. The grant
does not delete that factor the way *Allow set-up* does; a grant changes a role, not an authenticator.

The login is read with one extra `getUserById` call, and only when the role opens a window at all. A non-Admin grant
makes no auth call. The whole step is still best effort, as before: the role is already granted when it runs, and a
failure is logged, not shown.

## The proof (t2)

Driven with `scripts/lib/driven-session.mjs` against dev, on `test-shelter-2`. That shelter's Admin role is keyed
`dev_signin_admin_3006_sd69f66`, not `admin`, so the rule was proved against a role whose name says nothing (`#2stnm`).
Nothing was renamed, and the dev shelter's real Admin role was not touched. Signed in as that shelter's Admin at aal2,
it pressed each path and read `app_metadata` back with the service role:

| Path | Login | `two_step_setup_until` | Other keys |
|---|---|---|---|
| Change main role | existing non-admin login with a marker key | set | marker and `provider` kept |
| Change main role | existing login with a trusted authenticator | **not set** | `two_step_factor` kept |
| Approve access request | roleless login | set | `provider` kept |
| Add person, existing address | roleless login | set | `provider` kept |

All four test logins and their two throwaway roles were removed afterwards.

## Release note: none, on purpose

An Admin granting the role already saw the window open, so nobody would notice the fix. The one visible difference,
that an already-enrolled person re-granted Admin is not offered set-up again, is one nobody looks for.

## Buttons follow cards (deliverable 6)

This change adds no control. The Security page's controls are all behind `/admin/security`'s aal2 Admin gate. The page
was driven, not reviewed control by control, and no ungated control was noticed.
