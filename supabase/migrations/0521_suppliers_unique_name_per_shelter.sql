-- consumer: none (no app code reads this index; it is a constraint, and the loader already folds case before inserting)
--
-- A supplier's name is unique PER SHELTER (#bbase). Until now nothing stopped the same supplier existing twice:
-- suppliers carried only `suppliers_name_idx on (lower(name))`, a plain index, and 0384 - which widened
-- donation_receipts.number and fixed_outgoings.label to be per-shelter - found no unique key on suppliers to widen.
-- So the duplicates the 2026-12-11 supplier load left behind (Nam Ping/Namping, Pet Mart/PetMart) were not a bug in
-- the loader: they were allowed, and nothing stopped them recurring the next time anyone typed a name twice.
--
-- NO `nulls not distinct` HERE, and that is a correction worth recording rather than a detail. 0383 and 0384 needed
-- that clause because their shelter_id was still nullable, and a plain (shelter_id, x) key would treat every null
-- shelter as its own, letting duplicates through where the data was least settled. It does not apply to suppliers:
-- 0397 set shelter_id NOT NULL on every scoped table, so there is no null row for two nulls to collide as. Measured,
-- not assumed - the first version of this file carried the clause and a harness case for it, and the harness failed on
-- dev with "null value in column shelter_id violates not-null constraint", which is how the clause was found to be
-- decoration implying a guard nothing needs.
--
-- btrim and lower together, so "  Makro " and "makro" collide as they should - the same folding scripts/lib/supplier-load.mjs
-- already applies with `lower(btrim(...))` before it inserts, so the loader cannot now create a row this index refuses.
--
-- IT COVERS ARCHIVED ROWS TOO, AND THAT IS DELIBERATE. An archived supplier keeps its name, so after this an archived
-- "Makro" blocks creating a new "Makro" on that shelter. That is the right way round for this shelter: Lutan chose to
-- DELETE the nine stale rows rather than archive them, on 2026-12-11, precisely because "they can be unarchived which
-- then introduces issues" and "it needs to be a clean dataset". A partial index `where archived_at is null` would let a
-- live row and an archived row share a name, which is the state that made the duplicates hard to see in the first
-- place. If a shelter ever needs to reuse an archived supplier's name, the answer is to restore that row, not to make
-- a second one. (docs/decisions/2026-12-11-suppliers-unique-name-per-shelter.md)
--
-- Re-runnable. To undo: drop index suppliers_name_per_shelter_idx.
--
-- IT CAN FAIL ON DATA, which no `if not exists` protects against: if a shelter already holds two rows whose names fold
-- together, the index cannot be built and this file stops with a duplicate key error naming them. That is the correct
-- behaviour - it means somebody must decide which row survives - and it is why the production run of
-- scripts/check-production.mjs supplier-names comes first. Measured on production 2026-12-11, after the nine stale rows
-- were deleted: 65 supplier rows, 0 archived, "No two live names normalise to the same thing."

create unique index if not exists suppliers_name_per_shelter_idx
  on public.suppliers (shelter_id, lower(btrim(name)));

comment on index public.suppliers_name_per_shelter_idx is
  'One supplier of a given name per shelter (#bbase, 2026-12-11). Case and surrounding spaces are ignored, so "Makro" and " makro " are the same supplier. Different shelters each keep their own row for the same real business, which is what the shelter_id column is for. Archived rows are included: an archived name is still taken, and the way back is to restore that row rather than create a second one.';
