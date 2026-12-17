# Who paid a bill, and repaying them: the app half

`#stexp` t3. Schema: `2026-12-16-staff-paid-schema.md` (`0553`). No migration here.

## What was built
- **Who paid** on the bill form (new bill, change a filed bill, finalise a waiting card, "Add a bill" from a vet visit) and on the job bill form on a maintenance job. It asks what bill entry asks; changing it on a filed bill also asks `bills.correct`.
- The bill list says "Paid by X, not repaid yet" or "Paid by X, repaid <date>".
- `/bills/owed` (card Repay people, `bills.reimburse`): a box per person with their unpaid bills, the transfer slip, tick the bills, record; past repayments with slips and undo with a reason.

## Choices
- **Nothing is ticked to start with**; "Tick all" is one press. A repayment covers only what the person says it covers.
- **The slip is uploaded after the repayment is saved** (it needs the repayment's id). A failed upload leaves the repayment standing, says so, and the entry takes the slip again.
- **Names fall back to email.** `bills_owed()` and `bill_remittance_list()` return a blank name for a sign-in with no display name; the page fills it from `bill_payees()`, which falls back to the email.
- **What a person sees when a repaid bill is voided or edited:** they are refused with "This bill has been repaid. Undo the repayment first." (total, payer and void; the note, date and supplier stay editable).

## Not covered
- The spreadsheet import has no "who paid" column: imported bills are the shelter's. A payer can be set afterwards with Change.
- A card holder with `bills.record` only (photographs a receipt) cannot say who paid; whoever saves the bill does.
- A repayment's slip has no label of its own on the Files page.
- A repaid bill dated only to a year shows as January of it on the Repay people page: the functions return no date precision.

## Proof on dev
Driven with `driven-session.mjs`. A Bills-only login saved a bill paid by a person; `expense_report` for 2026 rose by exactly its total. A Repay-people-only login saw it, ticked it, attached a slip and recorded the repayment; the report did not move. A Correct-bills login was refused both the edit and the void. Undo put it back on the owed list; the report did not move.
