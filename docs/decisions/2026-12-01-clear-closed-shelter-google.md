# Clearing a closed shelter's stored Google connection (#sg4lz)

**Date:** 2026-12-01 · **Branch:** `claude/shelter-google-disconnect` · **Migration:** `0457_product_admin_clear_shelter_google.sql`

## What was missing

Archiving a shelter touches only `shelters.archived_at` (`0428`). A shelter that had left still had its rows in
`shelter_drive_credentials` (`0404`) and `shelter_calendar_credentials`: our client id, encrypted client secret and
encrypted refresh token for a Google account that is no longer our customer's to write to. Nothing removed them, and the
offboarding runbook said so at step 8. The only `delete` on the table was the rollback of a failed connect
(`src/lib/google/shelter-google-connect.ts`), not a disconnect.

## Why a product-administrator function and not a card

Both credential tables revoke everything from `anon` and `authenticated` and grant only to `service_role`. **No login
can read or write them, so there is no login that could hold a card for this and no shelter screen a card could open.**
The gate is `is_product_admin()` plus aal2, copied line for line from `0453:62-66`. Product administrator sits outside
the card system by Lutan's decision of 2026-11-18; **this follows that existing named exception and creates no new one.**

## Delete the rows, not null the secrets

The function deletes the shelter's row in both tables. Nulling the secret columns was considered and rejected, measured
against the reader in `src/lib/google/shelter-drive-decide.ts`:

- **No row** for any shelter but the fallback one (`FALLBACK_SHELTER_KEY`) reads as *"has not connected a Google Drive
  account yet"* and refuses. It never borrows another account. That is exactly the state a departed shelter should be in.
- **A row with nulled secrets** reads as *"connection is incomplete"*, attributed to the shelter, and a row with a
  `token_status` left behind is what the dead-token alert reads. It would look like a broken customer, not a closed one.
- `token_status`'s check constraint allows only `unchecked`, `ok`, `dead`; a "disconnected" value would have meant
  widening it for a row that serves no reader.

The record that a disconnect happened is the console's write-action audit row (`productAdmin.clearGoogle`), not a
husk row. If the shelter comes back, Reopen plus their Admin pressing **Connect** writes a fresh row, as it does for any
shelter connecting for the first time.

The fallback shelter is not special-cased: with no row it reads the environment's credentials, which are its own Google
account. Clearing it (only possible once it is closed) therefore returns it to the account it used before per-shelter
credentials existed. Noted, not guarded, because closing the fallback shelter is not a real case.

## The guard

Same shape and error codes as its siblings: `42501` for *product admin only* and *second step (aal2) required*, `22023`
for *no such shelter* and for **`this shelter is still open; close it first`** when `archived_at is null`. The console
maps that `22023` to *"This shelter is still open. Close it first, then clear its Google connection."*

## What it does not do

It does not touch the shelter's own Google account, Drive folder, files or calendar, and does not change
`shelters.drive_root_folder_id` (the harness asserts the folder id is unchanged). It does not revoke the grant on
Google's side: that is the shelter's own step in the runbook (Google Account → Security → third-party access). It does
not reopen anything and can be pressed twice harmlessly (the second press returns 0, and the console says there was
nothing stored).

## One stream, not two

The item allowed one stream if the console could call the function with no new card. It can: `src/app/platform/actions.ts`
already calls a dozen `product_admin_*` functions, and the press is one action and one control. So schema and press
shipped together; the schema-first rule exists so a migration does not wait on app code, not to split a function from
the one RPC call that uses it. The migration was applied to dev before the press was built.

## Where the press is

On the closed shelter's card (Product admin → **Show closed**), drawn only when the shelter is closed and only to a
product administrator who can write (`canWrite`). An open shelter is never offered it. It is also shown in the closed
shelter's settings view, which is what you see right after pressing **Close**. The control is in
`ProductAdminPanel.tsx`, which `website-lock-proof` also edited this batch.

## Why two migration files

`0457` holds the function and `0458` only hands it to `rls_definer` (the `0453:112-118` shape). CI's
`tenancy-migrations` and `hard-coded-security` checks asked for the owner change and the register entry after `0457`
was already applied to dev. An applied file is never edited, because the runner never re-runs one: dev would have kept
`postgres` as the owner, silently, while the file claimed otherwise. So the owner change is its own file. Because the
tenancy check looks for the owner in the same file, `scripts/lib/tenancy-catalogue.mjs` carries an entry saying it
is set in `0458`. This is still one migration-carrying PR (the planner confirmed it, 2026-12-01). The harness was re-run
after `0458`, so the function is proved to work under its real owner.
