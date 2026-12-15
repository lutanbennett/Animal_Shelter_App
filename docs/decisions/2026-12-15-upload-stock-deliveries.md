# 2026-12-15: the upload records stock deliveries where a line reads unambiguously (#blimp t49)

Lutan, 2026-12-14, reading the UAT load: "no deliveries were added". t32 concluded and left no task for them; t49 is the build.

## Step zero
Not built: no loader code made a delivery, and the description-to-ingredient list does not exist anywhere. `z04wr.t8`, which t32 named as its home,
is not in `docs/backlog-tasks.json` (z04wr has t1 to t12 with no t8), so this stream made the reader and filed z04wr.t13 (keep it as a named asset) and blimp.t52 (build the real map and measure).

## Where the translation lives
A two-column file (`alias,ingredient`) read by `--ingredients`, reader and matcher in `scripts/lib/bills-deliveries.mjs`. **The real file is private:
it lives in `.local/`, beside the supplier map.** Ingredient names are not financial, but the aliases are words copied out of real receipts, and the repo
is public. Only a made-up map is committed (in the tests). It is a named asset with its own reader, not a lookup inside the importer, because
inline document reading will need the same table.

## What counts as unambiguous (all four, else the line stays a plain bill line)
1. The name part matches exactly one ingredient (longest alias wins; two different ingredients on equal footing is ambiguous).
2. The ingredient exists in the shelter's ingredient list (`diet_types`) and its unit is a weight or volume the line's unit converts to (g, kg, ml, l).
3. The line is `<name> <size><unit> [x]<count> @<price> [= <total>]`, or loose `<name> <weight><unit> @<price> [= <total>]`, with no other words in the way.
4. count x price (loose: weight x price) equals the line's stated total and/or the bill line's amount within one baht. With no figure to check, it is not read.
Only a bill with a day-precision date and a named supplier gets one (a delivery needs the day it arrived), and only a line with no account of its own
(`bill_lines_one_subject`). Only split lines are read: one reading of an unsplit bill cannot be checked item by item.

## No double count
The bill line is the money. The receipt carries no cost and the delivery header no amount, and the line is pointed at the receipt (`stock_receipt_id`,
the same link the stock screen uses). Proven on dev inside a rolled-back transaction: one receipt, one linked line, cost 0, no header amount, nothing left behind.

## Scope
Food ingredients only. Medicines stay out, as t32 settled (a clinic supplier is never a delivery; medication units are a closed list). Nothing is loaded into UAT or production.

## Measured (dev, `--ingredients`, the no-date run, counts only)
18 lines would be read if the shelter held the ingredients (dev holds none of them); 32 food lines were attempted and left ambiguous (13 with other words in the way, 19 with no quantity).
The count that matters comes from running it against a shelter that holds the real ingredient list.
