# A shelter picks its own sign-in buttons — the schema half, and the specification for the app half (#prvpk)

**2026-11-30.** Migration `0455_shelter_sign_in_providers.sql`, harness `supabase/harness/0455_shelter_sign_in_providers_harness.sql`.
Applied to dev only. **`#prvpk` stays open**: this is the first of two streams, and the app half is **card-carrying** (below).

## This reverses a choice made hours earlier, on purpose

`#othsg` (PR #1948, `2026-11-30-microsoft-signin-beside-google.md`) shipped Microsoft sign-in with **every shelter getting every
button**, said so in `src/lib/auth/sign-in-providers.ts`, and advised against a per-shelter provider setting until two live buttons
were shown to be insufficient. **Lutan has now asked for it, which is his call**, on 2026-11-30: *"Lannacare may only want to show
Google, Shelter 1 may want only Azure and Shelter 2 may want both"*. The reason is **preference, not capability**: a shelter that has
never heard of Microsoft should not be offered it, and a shelter on Outlook does not want its staff guessing. It is not an oversight
in `#othsg`. **It is a presentation setting and must not grow into anything else**: which provider a person used is not a permission.

## The column (built, applied to dev)

| | |
|---|---|
| Column | `shelters.sign_in_providers text[]`, nullable, added empty |
| **NULL** | **every provider the environment offers.** Never "none". Every shelter is null today (20 of 20 on dev), so nothing changes until a shelter chooses |
| Constraint | `shelters_sign_in_providers_check`: null, **or** at least one element, no null element, every element in `{google, azure}` |
| Refused (harness-proven) | `{}`, `{NULL}`, `{google,NULL}`, `{gogle}`, `{microsoft}`, `{google,github}` |
| Accepted | `{google}`, `{azure}`, `{google,azure}`, null |
| Readable by | nobody but the service role (`shelters`, 0382). Read it as `shelter-settings.ts` reads every other `shelters` column: `createAdminClient({ shelterId }).from("shelters").select("sign_in_providers").eq("id", shelterId)` |

The names are **Supabase's provider names** (`azure`, not `microsoft`), the same strings as `SIGN_IN_PROVIDERS`.

### Constrained to the allow-list, not left open — and why

The open question was: constrain to the two names (a migration per new provider) or leave it open and intersect (a typo silently
ignored). **Constrained**, because the whole point of "at least one" is that a door stays open, and an open column would let
`{gogle}` satisfy it while naming no real provider. Adding a provider is already a code change to `SIGN_IN_PROVIDERS`; widening this
check is one more line in that same change: `drop constraint if exists shelters_sign_in_providers_check` and re-add it with the new
name. **Whoever adds a provider must do both, or the screen will offer a choice the database refuses** (a loud failure, not a quiet one).

## The intersection rule (for `offeredSignInProviders()`)

> **A shelter may hide a provider the project has on, and can never show one the project has off.**

So the app half changes `offeredSignInProviders()` **by intersecting, not by adding a second path**: it already reads the environment
from `/auth/v1/settings`; it additionally reads the serving shelter's `sign_in_providers` and returns, per provider,
`environment offers it AND (column is null OR column contains it)`. Then the floor:

- **If the result offers nothing, offer Google.** (The shelter chose only `azure` and this environment has Azure off.)
- `OfferedProviders` today types `google: true`. That has to loosen to `boolean` for a shelter that chose `{azure}` to lose the
  Google button — **the floor then lives in the intersection function, not in the type.** Keep it in one tested pure function
  (beside `providersFromSettings`), so the floor cannot be skipped by a second caller.
- **It must work with no session**: the login page is signed out. `actingShelterId()` reads the Worker's shelter header (on `next dev`,
  `DEV_SHELTER_ID`), not the session, so a server-side service-role read as `shelterNames()` does it needs no login. The other
  signed-out route is the one `public_site` takes: the Worker's `resolve_shelter_site(p_host)` lookup (`worker/shelter.mjs`, 0426/0428)
  returns it and forwards a header. Extending that function would be a second migration and a `worker/` change; **the service-role read
  is enough and is what this spec expects**, unless the app half finds a reason the header route is needed (say so in its decision file).
- **With no shelter** (the platform front door `cooperjaidee.org`, a script) it reads no column: environment only, as today.
- **The request-access page (`/login/request`) uses the same function**, so it never offers a provider the login page hides.

## Hiding is not blocking, and the screen must say so

Providers are switched on per Supabase **project**, not per shelter, so a hidden provider's flow can still be started by hand. The
column decides which buttons are drawn, nothing more. The Settings screen must say that in plain words (a shelter reading *only show
Google* will otherwise assume Microsoft is refused). **And nothing may read this column, or a login's provider, to grant or deny
anything** (`CLAUDE.md`; `sign-in-providers.ts`).

## The three guards — the app half builds these

1. **At least one button always remains.** The save refuses an empty choice before it reaches the database. (The database refuses
   it too; this is the courtesy that gives a sentence instead of an error.)
2. **The signed-in person cannot hide the provider they used themself.** It is on their own identity
   (`user.app_metadata.provider`, or the identity list), so the save checks: if the new choice is non-null and does not contain the
   provider of the current session, refuse it with a message saying why. This is the guard that actually prevents a lock-out; (1)
   alone would let a Google-using shelter save `{azure}`.
3. **Google is offered when the settings read fails or is slow.** The floor `#othsg` built (`providersFromSettings(null)` → Google)
   must also cover a failed or slow read of the **shelter's** column: on any error or timeout, treat the column as null (everything
   the environment offers), never as "nothing".

## The write path — NOT built here, because it needs a new card

**No existing card covers this.** `src/lib/permissions/cards.ts` has no card for sign-in or shelter-wide login settings. The only
shelter-side writes of `shelters` today are the Google connect (`#drvcl`, `src/lib/google/shelter-google-connect.ts`): the service
role, called behind `perms.isAdmin`. So, per the brief, **this stream stops at the column and the specification**: a new card cannot be
split across two PRs, because `check-cards-count` asserts the count from `cards.ts` (in `src/`) and `check-card-grants` proves the
database against it.

**What the app half builds (card-carrying):**

- **A new card** (suggested key `sign_in_settings`, label along the lines of "Sign-in buttons"), carrying one new activity
  (suggested `shelter.sign_in_providers` at `edit`), opening the Settings page it lands on. Added the way `diet_settings` was (0340):
  the card in `cards.ts`, its grants in a migration, the count in the checks. **Given to no role by the migration**; Lutan assigns
  cards himself. Admin needs nothing: the `perms.isAdmin` short-circuit already covers it.
- **The write**: a server action that checks `can(perms, "shelter.sign_in_providers", "edit")`, applies guards (1) and (2), and writes
  through `createAdminClient({ shelterId: actingShelterId() })` on the serving shelter only — recorded in the service-role registry
  (`serviceRoleSites`) as `#drvcl`'s write is. Or a `security definer` function gated on `has_permission('shelter.sign_in_providers', 'edit')`
  and scoped to `current_shelter_id()`; **either passes `check-hard-coded-security.mjs`; neither may name a role**. The service-role
  route matches how `shelters` is written today and keeps guard (2) (which needs the session's provider) in one place.
- **The control** is drawn only when the same `can(...)` is true (the buttons-follow-cards rule).

*A note for the planner, not a recommendation to Lutan:* `#drvcl` put the Google connect behind `perms.isAdmin` alone with no card,
and an Admin-only control here would follow that precedent on the same page. It is not chosen here, because `CLAUDE.md` says *"No
card for the activity? Create one."* and the Admin bypass is explicitly not a precedent. If that is wrong, it is the planner's to raise.

## Who can put it right from outside, if a shelter locks itself out

**What exists today:** the product-administrator console at `/platform` (`is_product_admin()` + aal2, outside the card system by
Lutan's 2026-11-18 decision) already sets other `shelters` columns through per-shelter `security definer` functions:
`product_admin_set_shelter_site` (0436), `product_admin_set_shelter_names` (0424/0437), `product_admin_set_shelter_archived` (0428).
**There is no such function for `sign_in_providers`.** So today the only way back for a locked-out shelter would be a hand-run SQL
update by someone with the database. **Whether the app half adds `product_admin_set_shelter_sign_in_providers` (a second migration,
0436's exact shape) is the app half's decision and the planner's to file.** It would fit the PADMIN rule *"one list, one surface
(managing shelters)"*.

## Not done here

The login page, the Settings screen, the dictionaries, `offeredSignInProviders()`, the card and the write. Nothing under `src/`.
