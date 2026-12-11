# One supplier of a given name per shelter, enforced by the database

**2026-12-11.** The production supplier load left duplicates — `Nam Ping` beside `Namping`,
`Pet Mart` beside `PetMart`. Cleaning them up was the obvious half. Lutan asked the question that
mattered: *"Can you confirm that suppliers are a unique dataset per shelter / So same supplier can
appear multiple times in the database for different shelters"*.

## What was measured

- **Per shelter, yes.** `suppliers.shelter_id` came in with `0384`; `0392` puts restrictive
  `shelter_scope_*` policies on every table carrying that column, chosen from the catalogue rather
  than a hand-kept list; `0390` gives the column a `current_shelter_id()` default; `0397` made it
  `NOT NULL`. So each row belongs to exactly one shelter and a login never sees another's.
- **The same real business therefore appears once per shelter**, as separate rows with their own
  branches, accounts and bills. That is the design, not a flaw.
- **But nothing enforced uniqueness WITHIN a shelter.** `suppliers` carried only
  `suppliers_name_idx on (lower(name))` — a plain index, which prevents nothing. `0384` widened
  `donation_receipts.number` and `fixed_outgoings.label` into per-shelter unique keys and **found no
  unique key on suppliers to widen**, because there had never been one.

**So the duplicates were not a loader bug. They were allowed**, and nothing stopped the next person
typing a name twice. Cleaning the data without this index would have been true for a day.

## The index

`unique (shelter_id, lower(btrim(name)))`. Case and surrounding spaces fold, which is the same
folding `scripts/lib/supplier-load.mjs` already applies before inserting, so the loader cannot create
a row the index refuses.

## Three choices worth recording

**It covers archived rows, deliberately.** An archived supplier keeps its name, so an archived
`Makro` blocks creating a second one. A partial index `where archived_at is null` would let a live
row and an archived row share a name — the exact state that made these duplicates hard to see. This
follows Lutan's own reasoning for deleting rather than archiving the nine stale rows: *"they can be
unarchived which then introduces issues"*, *"It needs to be a clean dataset."* If a name must be
reused, restore the row rather than make a second one.

**No `nulls not distinct`, unlike `0383` and `0384`.** Those needed it because their `shelter_id` was
still nullable, where a plain `(shelter_id, x)` key would treat every null shelter as its own and let
duplicates through. `0397` made the column `NOT NULL`, so there is no null row for two nulls to
collide as. **This was found, not reasoned:** the first version of the migration carried the clause
and the harness carried a case for it, and the harness failed on dev with *"null value in column
shelter_id violates not-null constraint"*. The clause was decoration implying a guard nothing needs.

**It can fail on data, and that is correct.** No `if not exists` protects against a shelter that
already holds two rows whose names fold together: the index cannot be built and the migration stops,
naming them. Somebody must then decide which row survives. That is why
`check-production.mjs supplier-names` is run first.

## What it is proved by

`supabase/harness/0521_suppliers_unique_name_harness.sql`, a `begin … rollback` harness asserting
against real rows: a duplicate on one shelter is refused; case and spaces fold; the same name on a
**different** shelter is allowed; a supplier with no shelter cannot exist; an archived name stays
taken; and a genuinely different name is still accepted, so the index is not simply blocking
everything.

## One thing this exercise proved by accident

The first version was applied to dev and then edited, and
`apply-migrations.mjs --status` reported **EDITED AFTER APPLY** with the file named — the checksum
check that merged as `#mdryr` only hours earlier, catching a real edit on its first day. The fix was
the honest one rather than re-recording a checksum over a drifted index: drop the index on dev,
`--forget` the row, and apply the corrected file, so dev matches the file exactly.
