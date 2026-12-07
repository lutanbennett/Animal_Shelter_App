# The reuse wipe stays a script (`#noscr`)

**Date:** 2026-12-07. Documentation only.

## Decision

`scripts/trial-wipe.mjs --all-but-sample` gets no console button. The route for a finished trial shelter is to retire it and
make a new one, which is already a press (`retireTrialShelter`, `product_admin_retire_trial`, `0453`/`0454`). Lutan chose
retiring over reusing on 2026-11-30 (`2026-11-30-trial-sandpit-retire.md`); this records what follows for the script.

## Why, so nobody builds the button

- Reuse keeps the shelter's id, number and history. `audit_log` is append-only (`0121`), so the next occupant's Admin could
  read who the last one was. A new shelter starts clean.
- A wipe that leaves one row behind is worse than no wipe: the new occupant inherits a stranger's data and nobody is looking.
- A button that empties a live shelter would be the most dangerous in the product, and would serve a route we do not want taken.

So it stays something a developer runs deliberately, with its guards: trial shelters only, never `lanna`, a dry run that
names every row, `--apply` only with the confirmed count, and an encrypted export first.

`--sample` is different and has its press (`0485`).

## Census notes, 2026-12-07 (findings, not work)

- `scripts/remove-shelter.mjs` takes its shelter key **positionally**, not as `--shelter`. A `--shelter` grep misses it,
  which is how `#noscr`'s count of eight went stale. A future census must look for both shapes.
- `scripts/drive-sharing.mjs` and `scripts/product-screenshots.mjs` involve `--shelter` and are **deliberately out of
  scope**: auditing a Drive tree and capturing the marketing site are operating the system, not a shelter.
  `drive-sharing.mjs` was given its `--shelter` on 2026-12-06 as a correctness fix. Neither is a regression.
