# A shelter picks its own sign-in buttons — the app half (#prvpk)

**2026-11-30.** Branch `claude/shelter-providers-app`, migration `0456_sign_in_settings_card.sql`. The specification is
`2026-11-30-shelter-sign-in-providers-schema.md`; this file records only what was chosen and what the spec did not foresee.

## This deliberately reverses #othsg

`2026-11-30-microsoft-signin-beside-google.md` shipped Microsoft sign-in with every shelter getting every button and advised
against a per-shelter setting. **Lutan asked for one the same day**, as a preference (*"Lannacare may only want to show Google,
Shelter 1 may want only Azure and Shelter 2 may want both"*). That is his call. `src/lib/auth/sign-in-providers.ts`'s header now says so.

## What was built

| Part | Where |
|---|---|
| The one intersection, with the floor | `offeredFor()` in `src/lib/auth/sign-in-providers.ts`, called only by `offeredSignInProviders()` |
| The signed-out read | `shelterSignInChoice()` in `src/lib/auth/shelter-sign-in-providers.ts`: service role, keyed by `actingShelterId()`, as `shelterNames()` reads |
| The card | `sign_in_settings` ("Sign-in buttons"), exactly `shelter.sign_in_providers` (yes/no), opening `/admin/sign-in-buttons`. Given to no role |
| The write | `saveSignInButtons()` asks `can(perms, "shelter.sign_in_providers")` and both guards, then `writeShelterSignInChoice()` writes the one column of `actingShelterId()` |
| The way back from outside | `product_admin_set_shelter_sign_in_providers()` (0456) and a **Show every sign-in button** control on `/platform`'s Website tab |

`OfferedProviders.google` is now `boolean`; the floor lives in `offeredFor()` only. Ticking every box stores **null**, not
`{google,azure}`, so a provider added later shows without a shelter having to choose again.

## The service-role route, not the header route

The spec's expected route held: `actingShelterId()` already carries the shelter on a signed-out request, so no `worker/` change and
no extension of `resolve_shelter_site()` was needed. The platform front door has no shelter, reads no column, and gets the
environment's answer, as before.

## The guards, and one thing the spec got slightly wrong

1. **Empty refused** in the action (`refusedEmpty`) before the database's own check.
2. **The saver's own provider.** The spec said "the provider of the current session". Supabase does not put the session's provider in
   a reliable place: `app_metadata.provider` is the login's **first** provider and `.providers` lists every linked one. So the guard
   is: **the choice must keep at least one provider the saver's login is linked to** (`choiceRefusal()`). A login linked to Google
   and Microsoft may hide either; a Google-only login cannot hide Google. An email-only login (no staff have one on production) has
   no provider to protect, and only guard 1 applies.
3. **A failed or slow read is null.** The column read has a 1.5 s abort and every error path returns null (every button).

**These guards stop the saver locking THEMSELF out. They do not stop a Microsoft-only holder hiding Google from Google-using
colleagues.** That is the shelter's own choice; the recovery is anyone it left a button for, or the console control below.

## Deliverable 11: the product-administrator setter — BUILT, deliberately narrow

Built in 0456, in `product_admin_set_shelter_site`'s exact shape (product administrator + aal2, header handling, recorded under
`database.declared` in `docs/hard-coded-security-registry.json`). **Why:** guard 2 protects only the saver, so a shelter can still end
up with its Admin unable to see the button they use, and without this the only way back was a hand-run SQL update. **Why the console
offers only "put every button back"**: showing and editing a shelter's current choice there would mean changing
`product_admin_shelters()`'s return type (a drop and re-create) for a screen whose only job is recovery. The function accepts any
valid choice; the control sends null.

## The migration needed one thing the spec did not mention

`card_grants` and `permission_activities` are the shared catalogue (no `shelter_id`), and `record_audit()` has stamped every audit
row with the request's shelter since `0402`. A migration sends no shelter header, so the insert failed `audit_log.shelter_id` NOT
NULL on dry-run. **0456 is the first catalogue insert since 0402.** It sets the header to the first shelter for its own transaction,
then clears it. The next card migration will meet the same thing.

## check-permission-catalogue G

G expects a `createAdminClient(` in a server-action file to sit beside an Admin check. This write is card-gated, not Admin-gated, so it
lives in the recorded helper and the action file holds no service-role client. G was not changed.

## Not a permission

Nothing reads `sign_in_providers`, or a login's provider, to grant or deny anything. The saver's providers are read in one place,
`saveSignInButtons()`, for guard 2 only. Checked with `grep -rn "sign_in_providers\|app_metadata" src/`.

## Measured on dev, 2026-11-30

Dev's Supabase project has **Microsoft off** (`/auth/v1/settings` → `azure: false`), so every shelter on dev draws Google alone,
whatever it chose. Two shelters on one build drawing **different** buttons cannot be shown on dev until Microsoft is switched on
there (#othsg's dashboard steps, Lutan's). What was shown instead is in the test plan.

**Nothing is visible to staff until `sign_in_settings` is given to a role** (Settings → Who does what). Admin sees the page now.

## The setter is owned by rls_definer (added 2026-12-01)

CI's `tenancy-migrations` refused 0456 as first applied: the setter was owned by postgres (BYPASSRLS). It reads and writes
`public.shelters` only and sets the shelter header itself, `product_admin_set_shelter_site`'s shape that 0440 moved, so 0456 now ends
with `owner to rls_definer`. The check asks for it in the same file, and 0456 had never reached `main`, so its dev row was removed with
`apply-migrations.mjs --forget` and the file re-applied (it is re-runnable). The two service-role helpers are also recorded in
`docs/service-role-sites-registry.json`, and `docs/card-walkthrough.md` was regenerated for the 62nd card.
