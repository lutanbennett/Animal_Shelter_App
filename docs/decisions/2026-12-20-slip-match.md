# A waiting payment slip suggests its bill (#bphfl t6, t16; #slgap t2, t3), 2026-12-20

**Built:** `src/lib/bills/slip-match.ts` (one pure rule, tested in `slip-match.test.mjs` on invented data), `slip-kind.ts`
(warnings), and a suggestion on a waiting slip in `src/app/bills/BillsInbox.tsx`. No migration. Nothing is attached by it.

**Step zero:** `slipBills` and the same-amount-within-a-week warning existed; nothing proposed a match. The alias table
`supplier_payees` (0573) was reused, not duplicated.

**The rule (Lutan's, #bphfl t6):** always the SAME calendar day, from the slip's real `bill_date`, never the day the card was
added. Strongest first: (1) amount + day + supplier, (2) amount + day, (3) supplier + day with a different amount, shown with
the difference. A slip settled on a stronger rung takes its bill out of the pool before weaker rungs run; what still competes
for a bill is flagged and listed, never guessed. A processor name points to no supplier; one name may point to several.
`parseAmount` reads `1.772.50` as 1,772.50 (one or two digits after the last separator is a decimal; three is thousands).
A slip with no amount, or no real date, gets no suggestion and the screen says what to type.

**Decisions settled here (PR body, not questions):**
- *A bill that already has a payment slip is still suggested*, marked "(already has a payment slip)": a part payment is real,
  and hiding the bill would hide the very case a person needs to see.
- *Duplicate warning and suggestion:* the suggestion is the first answer; the old same-amount-within-a-week warning is
  unchanged and still appears if a person presses Make a new bill, with a line pointing back to the suggestion when there is one.
  The warning is wider (a week), the suggestion exact (a day), so they cannot contradict: the suggestion is a subset.
- Candidates are looked up by the slips' days (all bills on those days), not only the 150 newest. Void bills are left out.
- The suggestion is drawn only for a login holding the Bills card (`bills.all`, what `attachSlip` asks).
- Warnings (`slip-kind.ts`, wages / personal / lump reimbursement / gateway) read the typed payee and note in general English
  and Thai words, warn beside Make a new bill and never refuse. Gateway also comes from a `supplier_payees` processor row.

**Emailed slip (#bphfl t16):** it arrives with no payee, amount or date, so nothing can be matched on arrival. Once a person
types the amount and date (the same fields as any slip) the same function suggests. What is left of t16 is a duplicate key
from the slip's reference, which needs extraction that can read the file.

**What the bulk run still needs:** (1) someone to read the 1,125 slips into `{amount, date, payee, note}` (#slgap t1; every
slip's date is in its file name), (2) the production bills load (#blimp t29), (3) call `matchSlips(allSlips, billsInWindow,
payees)` once over everything, so competition between slips is seen, then `slipKind` to set aside wages/personal/lump/gateway
first. The 29% of slips on a day with no bill come out as `kind: "none"`: the missing-receipt list. Kbank file-name codes
remain undecoded.
