# #achid schema half: LINE, Messenger and WhatsApp ids on the account holder (0464)

Lutan, 2026-12-02: *"Need to add line ID, Meseenger ID and whatsapp ID to the Account holder contacts in the product console"*.
This is the schema half. The console half (`#achid`, still open) builds from this file alone.

## What landed (`0464_account_holder_messaging_ids.sql`, applied to dev)

**Columns on `shelters`**, all `text`, nullable, no default, no constraint:

| column | holds |
|---|---|
| `account_holder_line` | raw LINE id, e.g. `somebody` or `@officialaccount` (never a link) |
| `account_holder_messenger` | raw Messenger username (the part after `m.me/`) |
| `account_holder_whatsapp` | phone number WITH country code, e.g. `+66812345678` |

**`product_admin_shelters()`** (no arguments): 0462's function unchanged, plus three trailing output columns.
Returned columns before (30): `id, key, name, created_at, hosts, has_host, has_admin_role, has_admin_login, has_receipts, has_defaults, has_site_content, drive_status, calendar_status, display_name, short_name, primary_host, account_holder_name, account_holder_email, account_holder_phone, account_holder_location, enquiry_id, archived_at, public_site, attached_hosts, is_trial, trial_started_at, trial_ends_at, receipt_series, receipt_issuers, receipt_series_correctable`.
After: the same 30 in the same order, then `account_holder_line text, account_holder_messenger text, account_holder_whatsapp text`.

**`product_admin_set_shelter_account_holder`**: the 5-argument function is REPLACED by one 8-argument function,
`(p_shelter uuid, p_name text, p_email text, p_phone text, p_location text, p_line text default null, p_messenger text default null, p_whatsapp text default null) returns void`.
Same guard as 0428 (product administrator, aal2, "no such shelter"). Blank or whitespace stores null. Limits: LINE and Messenger up to 100 characters, WhatsApp up to 60 (`22023`).

**Why defaults, and why not an overload** (first tried, and the `test` gate refused it): two signatures make a five-key call ambiguous to PostgREST (PGRST203), and `scripts/check-rpc-inputs.test.mjs` reads one signature per name. With defaults the live console's five-key call keeps working until the console half deploys; it writes null to the new columns, which are all null today. The console half sends all eight keys, and a caller that omits a key CLEARS that field, so it must always send them.

## The answers

1. **Optional, kept out of the readiness expression.** `account_holder_name && display_name && short_name` (`ProductAdminPanel.tsx` near line 133) must NOT gain the new fields: every existing shelter has null in all three, so its dot would go red the day the migration lands, reading as a fault. The console half must not re-decide this.
2. **Store the raw id, build the link at render.**
3. **WhatsApp is stored WITH country code**, digits optionally preceded by `+`. No database constraint (one would reject a number a shelter already holds; there are none today, but a constraint is not the place to guess every country's format). The form's help text must say so.

## URL shapes (built at render, never stored)

- **LINE: reuse `lineLink()` at `src/lib/site/content.ts:119`. Do not move or change it.** Its real output is `https://line.me/R/ti/p/~<id>` for a personal id and `https://line.me/R/ti/p/@<id>` when the id starts with `@`; a pasted `https://` URL is passed through. (The backlog item's `line.me/ti/p/~<id>` was written from memory; the helper's `/R/ti/p/` form is the one in use.)
- **Messenger:** `https://m.me/<id>` (`encodeURIComponent` the id; strip a pasted `m.me/` or `facebook.com/` prefix is optional).
- **WhatsApp:** `https://wa.me/<digits>`: digits only, no `+`, spaces or dashes. A number without a country code makes `wa.me` fail silently, so render a link only when the stored value has a leading `+`, otherwise show the text plain.

## Help text per field (for the form)

- LINE ID: "The LINE id, e.g. somebody. Start with @ for an Official Account."
- Messenger ID: "The Facebook username, the part after m.me/."
- WhatsApp number: "The phone number with country code, e.g. +66 81 234 5678. Without the country code the WhatsApp link will not work."

## Files the console half touches

1. `src/app/platform/page.tsx`: its shelter row type/mapping gains the three fields.
2. `src/app/platform/actions.ts` (the account holder action, near line 527): pass the three values to the 8-argument function; validate lengths to match the above.
3. `src/app/platform/ProductAdminPanel.tsx`: three inputs with the help text, rendered links, readiness expression untouched.

## Guard and tenancy

The `product_admin_*` functions sit outside the card system by recorded decision. The new overload copies 0428's guard line for line (`is_product_admin()` plus aal2) and invents nothing. `check-tenancy-migrations.mjs` is satisfied by `alter function … owner to rls_definer` plus the revoke/grant lines, so no `ALLOWED` entry was needed.

## Proof (dev, `supabase/harness/0464_account_holder_messaging_ids_harness.sql`, begin…rollback)

Acting as a dev product administrator at aal2: set all seven fields on one shelter and read them back through `product_admin_shelters()`; blanks became null; a five-key call still works (new columns null); the row count (25) was the same before and after; every other shelter's name and the three new columns were identical before and after. Result `HARNESS PASS`. The dry run of 0464 was `ok` (no dependency on another pending file).
