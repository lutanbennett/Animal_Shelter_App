# Remembered supplier names: learn on a person's correction (#lrnnm t3)

Lutan, 2026-12-21: *"no remember this button, it should just automatically save into the translation table."*

**Step zero.** Before this change a supplier chosen for a bill made from a payment slip learned nothing: only `attachSlip` (`src/app/bills/actions.ts`) wrote a `source: "learned"` row into `supplier_payees`. No migration is needed; `supplier_payees` (0573) is the table the bills reader already uses.

**What it does now.**
- `writeBill` (`src/lib/bills/save.ts`): when a slip is made into a bill (`make_bill_from_slip`) and the person chose a supplier, the payee name printed on the slip is inserted for that supplier, `source: learned`, insert only, after the bill is saved (a failure here never undoes the bill). Same card as the table's insert policy: `suppliers.directory` at edit; without it nothing is learned.
- A name already held for that supplier (typed, or the suggestion the person kept) conflicts and is left as it is. A typed row is never overwritten.
- A name chosen for a second supplier adds a second row; the matcher (`payeeSuppliers`) then sees two suppliers and does not pick.
- `src/app/bills/page.tsx`: a slip whose name is held for exactly one supplier opens the new-bill form with that supplier chosen. Two suppliers: left blank for a person.
- It never learns from the machine's guess: the only printed name on a card is the slip's payee, and only a person's save teaches it.

**Not done:** no message tells the person it was remembered (the earlier attach path has one); the Remembered names page already lists the row.
