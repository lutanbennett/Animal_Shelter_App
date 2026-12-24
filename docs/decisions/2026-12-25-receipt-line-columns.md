# A receipt sentence split into the sheet's own boxes (#bagcs t4)

2026-12-25. Counts only: the workbook is financial data and this repository is public.

**Step zero: what wrote the Hi-Life line as one sentence?** Nobody in `scripts/`. It is Lutan's own typed example from 2026-12-23 (the #bagcs t1
detail), kept as the fixture in `scripts/bills-deliveries.test.mjs`. The converter writes descriptions through unchanged, the sheet loader
(`bills-sheet-load.mjs`) reads the product/qty/weight/unit columns only when a person typed them (#blimp t61, already done), and `readLots`
parses such a sentence only to make a delivery, never to fill columns.

**What is new:** `scripts/lib/bills-receipt-columns.mjs`, `splitReceiptLine(description, amount)` returns product, qty (packs), weight (pack size),
unit, unit price, per-lot amount, plus the sentence's gross and discount. The original wording is returned untouched as the description; every
split row carries `source: "extracted"`, so a person's typed value is never overwritten and a later model re-run can tell them apart. Lots must add
up to the stated gross (or the line amount) and gross less discount must be the amount paid, else the line stays whole with a flag (`figuresDisagree`,
`noSizeOrProduct`, `notLots`): flagged, never guessed. `countSplits` gives the dry-run counts.

**Measured on the private workbook, 2026-12-25 (2,690 lines):** 0 split, 2,690 left whole (2,289 no size/product shape, 401 not lots). The sentence
shape is Lutan's new way of writing, not how the 878 production bills were written, so the production load is unaffected and nothing is wired
into the loader yet. **Not done, for the planner:** feeding `splitReceiptLine` into the sheet's columns when a scan is read waits on #z04wr.
Production and UAT untouched; no migration.
