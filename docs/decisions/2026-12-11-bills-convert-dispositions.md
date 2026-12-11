# The bills converter learns the three dispositions

**Date:** 2026-12-11 · **Backlog:** `#bbase` task 3 (converter half) · **Spec:** `2026-12-11-bills-no-name-flag.md`

## How a person marks "no name on the receipt"

In the supplier map's **supplier name** column they type `(no name on receipt)` (any case) and leave **supplier location** empty.
Chosen over a fifth column because existing four-column maps keep working unchanged, and over a bare word because no real shop
is called that. **A blank still means "not looked at yet".** The marker with a supplier location is refused with an error, so a
marked row can never also carry a supplier.

## Where the flag goes

The importer (`src/lib/bills/import.ts`) rejects any column beyond the template's nine, and `src/` is another stream's. So the
import CSV is unchanged and the converter writes `<out>.no-name.csv` beside it: `row` (the line in the import file) and
`no_name_on_receipt`. `convert()` also returns `noNameFlags`, parallel to the emitted rows, and is `false` whenever an account is set.
**Still to build:** the importer must read that sidecar (a task is on `#bbase`).

## Measured on the real file, 2026-12-11, map unfilled

977 general bills: 0 named, 0 flagged, 977 untagged. Every one has a Location text, so none is blank; the planner's 804/173 is the
database's split, not the source's. Counts only; nothing financial is recorded here.
