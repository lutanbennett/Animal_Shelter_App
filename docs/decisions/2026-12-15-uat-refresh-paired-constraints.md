# The UAT refresh empties login columns together with what a CHECK constraint pairs them with (`#uatrf` t13)

**Found 2026-12-14**, on the first refresh that copied: table 107, `adoption_update_submissions`, `23514` on
`adoption_update_submissions_reviewed`, `check ((reviewed_at is null) = (reviewed_by is null))`. UAT has no production
logins, so the copy empties `reviewed_by`; the pair kept `reviewed_at`.

## What changed

- **`alsoEmpty`** on a plan entry (`worker/uat-refresh-plan.mjs`): columns emptied with a login column because a CHECK pairs
  them. `adoption_update_submissions` empties `reviewed_at` with `reviewed_by`, so on UAT the submission reads as not yet
  reviewed, which is true there. No reviewer is invented.
- **`merch_orders.paid_by` is now `stand-in`**, not `null`. `merch_orders_paid_stamped` needs `paid_at` and `paid_by` both set
  on a paid order, so emptying either leaves a paid order that fails, and emptying both makes it not paid, which is a different
  fact. UAT's Admin login stands in as payer, as it already does for the bills tables. **It copied cleanly at position 51 of the
  failed run only because production has no paid merch order yet**: a green run was no evidence.
- **The check.** `scripts/lib/schema-from-migrations.mjs` now reads CHECK constraints (inline and table-level, dropped with
  their constraint or column). `scripts/lib/uat-refresh-constraints.mjs` finds every one that names a column the copy empties.
  A `(a is null) = (b is null)` pair passes only when both are emptied; anything else must be acknowledged in
  `scripts/check-uat-refresh-coverage.test.mjs` with a reason, and an acknowledgement that stops matching fails too. The old test
  read NOT NULL and could not see either table.

## What the check cannot see

It reads the migrations, so a constraint reaching an emptied column **through a function or a trigger** is invisible to it, and
so is a constraint whose text the reader mis-parses. A live version asking `pg_constraint` / `pg_trigger` on UAT is the next
step and is not built here.

## Raised, not built: should a failed run be resumable?

`nextWork()` skips done tables within a run, but a failed run is finished, so Start copies all 129 again; reaching the last 23
tables after a fix costs the whole hour. Recommendation: yes, a "continue failed run" press that reuses the run's recorded done
tables, but only once the copy is idempotent per table. Belongs on `#uatrf` t6.
