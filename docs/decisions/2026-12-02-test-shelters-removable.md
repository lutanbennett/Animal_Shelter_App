# Making a test shelter removable: `remove-shelter.mjs --clear` (#tstrm)

**Asked by Lutan, 2026-11-28:** remove the two test shelters from production (not archive them). They were made on
production on our advice, before test and UAT existed. `remove-shelter.mjs` refused, correctly, because they were not inert.

## What blocked removal, table by table

Production, read-only, 2026-12-01 (`test123`): `bill_kinds` 14, `retention_runs` 11, `frequency` 10, `site_pages` 8,
`translations` 8, `audit_log` 4, `public_stat_switches` 4, `site_content` 1 = 60 rows, 8 tables. That is the seeded
default set (`seed_shelter_defaults()`, 0417/0419) plus the translations its site pages make and the retention job's runs.

Reproduced on dev without reading production again: a fixture shelter seeded with the same rows refused with **the same
8 tables and the same 60 rows**, including 4 `audit_log` rows, which the 4 `public_stat_switches` inserts wrote.

## The finding that shapes the tool

`public_stat_switches` carries a `record_audit()` trigger. **Deleting those rows would write 4 more `audit_log` rows for
the shelter**, so a clear that deleted them would make the shelter permanently un-removable while the guard stands. So the
tool refuses on two conditions, both read from the catalogue each run (no hard-coded table list):

1. any `audit_log` row for the shelter, named as a decision owed by Lutan;
2. any row in an audited table (one with a `record_audit()` trigger), for the reason above.

The `audit_log` append-only trigger (0121) is not touched, bypassed or disabled by any route.

## Why the clearing lives in the existing tool

`remove-shelter.mjs` already owns the refusal and already reads every `shelter_id` table from the catalogue, so a table
added later is covered in one place. A second script would be a second list to keep in step.

## How it clears

`--clear` (with `--apply`) runs ONE `do` block: delete each table's rows for the shelter, retrying any refused by a foreign
key from another of the shelter's own tables on the next pass (each attempt is a subtransaction); if a pass makes no
progress, something outside points in and the whole block aborts. Then the shelter row is deleted, and must be exactly one.
**Either the shelter is gone or nothing changed: there is no half-cleared state.** `--clear` without `--apply` runs the same
block and rolls it back deliberately, so the dry run proves the deletes would succeed. No migration, no definer function:
the Management API runs as the owner, exactly as the existing tool did.

## Proof on dev (2026-12-02)

Two fixture shelters: `tstrm-clear-fixture` (52 rows in the 6 non-audited tables) and `tstrm-audit-fixture` (the full
60-row, 8-table shape of `test123`). Every other shelter's row count in all 115 `shelter_id` tables, plus the total
`audit_log` count, was snapshotted before, after the refusals and dry run, and after the clear: **identical each time.**

- `tstrm-audit-fixture --clear --apply`: REFUSED by name (audit_log 4; public_stat_switches audited), exit 1, nothing changed.
- `tstrm-clear-fixture --clear`: dry run succeeds, rolled back, exit 0.
- `tstrm-clear-fixture --clear --apply`: "Cleared 52 rows in 6 tables and deleted", exit 0; shelter gone; 0 audit rows
  written for it.

`tstrm-audit-fixture` stays on dev: by design the tool cannot remove it, which is the point it proves.

## The question for Lutan (ANSWERED 2026-12-02: yes, and the guard function was narrowed: see 2026-12-02-audit-row-scope.md)

Whether `audit_log` rows for a shelter **we created for ourselves** may be removed with it, when the guard says no row is
ever deleted. **They record our own test activity, not a shelter's history.** That fact is why this case is easy, and why
it is **not** a precedent for `#sndpt`'s trial shelters, whose audit rows belong to a real trial customer.

## Production hand-over, for whoever runs it after his ruling

Nothing was run against production by this stream. If the ruling is **no**, there is nothing to run: the shelters stay
archived. If it is **yes**, a later stream builds that route first; until then the steps below will refuse, correctly.

1. Read the second test shelter's key off the production console's shelter list (tick **Show closed**). It has never been
   written down and must not be guessed.
2. `node scripts/remove-shelter.mjs --env production test123 --clear` — expect a list of rows and either a refusal naming
   `audit_log` (today) or "Dry run: every row above deletes cleanly…".
3. Only on that dry-run line: the same command with `--apply` added — expect "Cleared N rows in M tables and deleted
   "test123", in one transaction. Rows left with that id: 0."
4. Repeat 2 and 3 with the second key.

Each command needs a bare exact-match allow rule in Lutan's user settings (see 2026-11-21-remove-one-shelter-script.md).
