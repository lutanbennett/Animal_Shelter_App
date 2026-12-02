# The release-mail subject and the stored `short_name` (#shnm8)

**Finding: the item's premise was wrong, and the real trap was different.** Read 2026-12-02.

## What the code does
- `scripts/populate-shelter-settings.mjs` writes ONE column, `shelters.drive_root_folder_id`. It never writes a name. Running `--apply` cannot change `short_name`.
- `scripts/deploy.mjs` (announce) builds the release mail with `buildReleaseMail(majors, SITE_ORIGINS[envName], DEFAULT_SHELTER_NAMES)`: a code literal on the deploying machine, not the `shelters` row. The Worker relay only prefixes `[Production]`.
- So today a stored `LCA` has reached no subject, and populating would not change one.

## The two subject lines (deliverable 7)
- Today: `[Production] Lanna Care release 0.52.0: <title>`
- If the mail read the stored name (what a future change to deploy.mjs would do): `[Production] LCA release 0.52.0: <title>`

## What now prevents a silent change
1. `src/lib/release-mail.test.mjs` fails if deploy.mjs stops passing `DEFAULT_SHELTER_NAMES`, with a message saying this is the shelter's own name decision.
2. `check-shelter-settings.mjs` prints both subject lines whenever `short_name` differs. `populate-shelter-settings.mjs` prints them every run, before any write, with a line saying it touches no name.
Chosen over a populator-only preview because the populator was never the path; the guard sits where the real change would be made.

## Where "LCA" came from: NOT ESTABLISHED
Migration 0400 set `Lanna Care` where null; 0437 only fills blanks. So something overwrote it after. `LCA` is the receipt-number prefix (0168), so it may be deliberate. The likely route is the product-console names form (`product_admin_set_shelter_names`, 0424/0437), but there is no audit of that press and production ad-hoc reads are not allowed here. Not guessed.

## Who decides
The shelter, not engineering. Left unchanged. If `Lanna Care`: set it in the product console. If `LCA`: change `DEFAULT_SHELTER_NAMES`, the check's `want`, and the test together.

## Readings (2026-12-02)
- Production `check-shelter-settings.mjs`: UNPOPULATED (drive folder empty, safe) and NAME DIFFERS short_name stored "LCA". NOT CLEAN, exit 1.
- UAT: `DIFFERS lanna: stored drive folder is not this environment's variable`. UAT's names matched (no NAME DIFFERS). Different finding from production; not the same divergence.
- Test (dev): UNPOPULATED only.

## If someone populates production (numbered, not done here)
1. `node scripts/populate-shelter-settings.mjs --env production` (dry run) and read the subject lines it prints.
2. `--apply` sets `shelters.drive_root_folder_id` for `lanna` to the environment's folder id, only if empty.
3. Nothing else changes: no name, no subject, no mail.
