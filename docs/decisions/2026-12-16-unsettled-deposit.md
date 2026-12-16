# A deposit that never settles: what it becomes

`#bdpst` t9. **Design only; nothing is built. Both questions are answered; nothing is left to decide.**

**Answered by Lutan, 2026-12-16:** 1 = **A** (*"A: Close button"*); 2 = **A** (*"A, its own card"*). So: a "Close deposit" action, asked for by a new activity `bills.deposit_close`, carried by a new card "Close deposits". The options below are kept as what was offered; B and C are not to be built.

## Where it stands

`/management/expenses/deposits` lists every deposit whose Deposit lines do not add to zero (`open_deposits()`, 0548), with supplier, date and balance. It shows age only. It writes nothing off and calls nothing overdue. A deposit the hospital kept, or a utility deposit held until the account closes, stays there.

## 1. What can be done about one?

- **A (recommended): a "Close deposit" action.** You pick the real type (for example Procedures), give a reason, and confirm. The balance moves off Deposit onto that type, dated the day you decide.
- **B: A, plus a "held, not overdue" mark** for utility and rental deposits. The report has no "overdue" today, so the mark would only label and sort those rows; it can be added later without redoing A.
- **C: nothing.** They stay listed.

Answer **A / B / C**.

## 2. Who may close one? (only if A or B)

- **A (recommended): its own card, "Close deposits"**, with a new activity `bills.deposit_close`. Writing money off is a decision, separate from fixing a typing mistake.
- **B: the existing Correct bills card** (`bills.correct`). One card fewer; anyone who can fix a bill can also write a deposit off.

Answer **A / B**.

## Option A tested against the card rules

- **The button asks `bills.deposit_close`**, the same activity the database function checks, and is drawn only for it. No role is named. No second approver. Admin has it through the existing bypass.
- **The card must apply the access that makes it work.** The page asks `reports.expenses` (read), so the card carries that too. `save_bill()` asks `bills.all` and `bills.correct`, so closing needs its **own database function** asking only `bills.deposit_close`; without one the card would offer a button that is refused.

## How A records it (not a question)

A new entry dated the decision day, with the same supplier, a total of **0**, a Deposit line of minus the balance linked to the deposit bill, and a line of plus the balance on the chosen type, with the reason as its note. The existing report then drops the deposit because it nets to zero, and no earlier month is re-typed (Lutan, `#bdpst` t7). Totals are unchanged; only the type moves, in the month of the decision. The entry has no receipt and must say on screen that it is a closing entry.

**Only a positive balance can be closed.** A negative one (more came back than was paid) would need a negative line of an ordinary type, which 0543 refuses. That is a mistake to correct, or a later question if it ever really happens.

To check when building, not verified here: that `save_bill`'s constraints accept a zero total with these two lines, and that a closing entry is not counted as a missing receipt.
