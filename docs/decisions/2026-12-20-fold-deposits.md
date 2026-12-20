# Deposits are payments: fold each into the bill it paid (2026-12-20, #blimp t57)

**Step zero:** no script folded deposits; `load-bills.mjs` only knew a *Deposit line* settling an earlier deposit bill (0543). The gap was present on `main`.

## The rule (Lutan, 2026-12-20)
The line items are the cost of a visit; a deposit is a payment against it. One bill at its full cost, two payments.

## What was built
- `scripts/lib/bills-fold.mjs` (pure; tested with invented rows in `scripts/bills-fold.test.mjs`). A deposit pairs with a later bill of the **same supplier account** that names the **same animal** within 45 days, and **only when that bill states a grand total equal to deposit + bill to the satang** and exactly one bill qualifies. Never by amount alone. A "deposit X, balance Y" row whose parts add to its amount splits in two. A bill that says it was paid *from* a deposit is a bill, listed apart.
- `load-bills.mjs --fold-deposits` applies the plan to the parsed rows in one step: the bill takes the full cost, the deposit row leaves, and the deposit's date, amount and wording go in the bill's note. **Every other row keeps its line number**, so the sidecars and the workbook's ids still point at the same bills. A split row's own lines are dropped; its two bills carry one line each.
- `scripts/bills-fold-deposits.mjs`: counts to the console, a private list to a file the caller names (the Desktop).
- No migration. The two payments live in the bill's note for now; their slips attach as `payment_slip` attachments, and a bill can already hold several.

## Measured on the 1,133-row import file (counts only)
2 deposits folded; 1 row split into two payments; 8 deposits left as their own row (2: no later bill of that animal; 2: later bills state no total; 4: no animal named); 1 bill says it was paid from a deposit. File total before and after: identical, because the deposit was already counted once; the fold moves it onto the bill and removes its row.

## The open question, answered
The load does **not** take lines and amount as given: `billEntries` refuses lines that add up to *more* than the bill. Before the fold, a discharge whose lines sum to the full cost could not load. Lines summing to less leave the rest Unallocated, as before.

## The workbook
Read only, on a copy. Four bills' lines exceed their sheet total. With the folded amounts in the import file, the two folded bills' sheet totals differ from it, because his workbook still holds the old totals. That edit is his (t59).

## Re-runs
The plan is a function of the import file alone, so a re-run plans the same folds and a newer workbook cannot lose them (test: *a re-run changes nothing*).

## Not done, on purpose
Eight deposits wait for his answer (t58). Slip matching is by amount, so a folded bill's two slips match once slip matching accepts two payments on one bill: `slip-sheet-by-payee`'s ground, not this stream's.
