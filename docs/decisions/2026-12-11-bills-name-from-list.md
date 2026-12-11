# Naming a filed general bill from the list (#bedit)

**Date:** 2026-12-11 · **Migration:** none.

- `setBillSupplier` (`src/app/bills/name-actions.ts`, new file so `actions.ts` stays with its other stream) sets `account_id` and `no_name_on_receipt` together: a supplier writes the flag `false`, the flag writes the supplier `null`. The contradiction pair cannot be written by it.
- **Gate:** it asks `bills.general` AND `bills.correct`, read from `general_bills_update` (0520), which asks both. Not `bills.general` alone as the decision file `2026-12-11-bills-no-name-flag.md` said: that would draw a control the database refuses. The page draws the control under the existing `canCorrect`.
- **Other paths that could write the pair:** `recordGeneralBill` writes `no_name_on_receipt = !(account) && ticked`, so it cannot. `matchBill`/`matchBillToJob` write other tables. The converter is documented not to. No database check enforces it (0517, on purpose).
- Un-ticking with no supplier chosen returns the bill to the queue.
- Found, not fixed: `BillRowActions` Change form needs a reason; naming does not (a supplier is not a correction of a figure); the audit trigger still records before and after.
