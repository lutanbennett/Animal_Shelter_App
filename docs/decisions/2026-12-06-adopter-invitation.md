# The adopter invitation and address capture (#adsgn, option (b))

Lutan chose (b) on 2026-12-06: *"(a) plus the invitation (3) and the address capture (4)"*.

## What was measured, on the dev project, 2026-12-06 (not reasoned)

| Candidate | Result |
|---|---|
| `disable_signup` | **true** on dev (`/auth/v1/settings`). Production's value is the item's claim and was NOT measured here. |
| `auth.admin.createUser({ email, email_confirm: true })`, no password, no `app_metadata` | Works despite `disable_signup`. `app_metadata` is just `{provider: email}`. |
| `auth.admin.generateLink({ type: "magiclink" })` on that login | Returns a `hashed_token`; `POST /auth/v1/verify` with `type=magiclink` and that hash issues a session. `/auth/confirm` does exactly that, so the link works in any browser. |
| Google sign-in alone | Cannot create the login under `disable_signup`, so a login must exist first; once it does, the match is on the verified email. |

**Chosen:** create the login without a password (only if the address has none), generate a one-time sign-in link, and mail it on the shared layout under the shelter's name, Thai and English in one mail (as `auth-mail.ts` does). The mail also says to use Google with the same address once the one-hour link has lapsed.

## `createAuthLogin()` was NOT reused

It sets `MUST_CHANGE_PASSWORD` and `SETUP_OPEN_UNTIL`, which is the staff first-login path (temporary password, then authenticator set-up). That is wrong for an adopter, and its guard is a product-administrator press at aal2. `src/lib/adopter/invite.ts` makes the login with neither flag and no password.

## What authorises it

The invitation rides on the existing **`placement.rehome`** activity: `rehomeResident()` asks `can(perms, "placement.rehome")` and records the Adopt or Foster placement, and only then, if staff ticked "Email them an invitation to the website" on that same form, `inviteAdopter(carerId)` runs for that placement's carer in the serving shelter. The tickbox is on the form that action serves. No new card, no new column, no migration: `migration=none` held.

## Address capture

The new-carer email field now reads "Email — the address they will sign in with" with a hint, in both languages. The signed-in page's "no animals" message names the address it looked up (`noAnimalsFor(email)`). A carer chosen from the list uses the email already on their contact.

## The account's reach is unchanged

The login holds no role, no card and no flag. What it can reach is decided, as before, by `loadAdopterScope()` and `adopter_may_submit()`. `scripts/check-portal-account.mjs` (stale since `0397` made `shelter_id` not null; fixed here by passing the dev shelter) now passes: 121 tables swept, a login with no role and no card reads none. `docs/hard-coded-security-registry.json` records `invite.ts` as a service-role site with its guard. CLAUDE.md's exception is untouched.

## Not driven

The dev project has no mail key (`RESEND_API_KEY`), so the send itself was not driven; the pieces were measured separately (above) and the mail content is unit-tested. A failed or missing-email invitation shows a one-line notice on the resident's page after the save.
