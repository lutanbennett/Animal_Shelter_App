# Staff pay a bill and claim it back: the shape, and six answers

`#stexp` t1. **Design only; nothing is built.** All six are answered.

## Answered so far (2026-12-16)

- **1, who paid: one list of Contacts and staff sign-ins together.** Lutan: *"a foster carer can be reimbursed for a medical emergency and a staff member can be reimbursed when they pay for some building material"*, then *"yes, one list of both"*. **Staff are picked from sign-ins and are never added to Contacts.** Lutan: *"I don't want staff to be displayed on the contacts list"*, then *"yes, pick staff from sign-ins, never add them to Contacts"*. So a bill records **either a contact or a sign-in**, never both, and no contact is ever created. Someone who is both, matched by email address, is listed once, as staff. This replaces options A, B and C below.
- **6, who pays: several people (B).** Follows from the two examples above.
- **2, bill state: A, worked out, never typed.**
- **5, the screen:** Lutan: *"A, when transferring money to someone the payer would load up the transfer receipt, select the payee and then tick the related bills that are being reimbursed"*. So the repayment is made in that order: transfer slip, payee, bills. The slip first is also document-first: a later reader could fill the date, amount and payee from it. No monthly statement was asked for.
- **3, part payment: A, whole bills only.** Lutan: *"A, whole bills only"*.
- **4, a settled bill: A.** Lutan: *"A, refuse until the repayment is undone"*.

**Nothing left to decide; buildable now.** The options below are kept as what was offered.

## Settled, not a question

Lutan, 2026-12-14: *"monthly remittance to a staff member is not an expense, it's a reconciliation of costs."*
The bill is the cost, recorded when the thing was bought. The remittance only says the person has been paid back for named bills. It must never appear in the expense figures.

**Also settled the same day:** the remittance keeps the **transfer slip**. The slip proves the person was paid, not what was bought; the bills and their receipts still do that.

**Also fixed, by the item and the card rules:** no second person approves anything. The record is the control.

## How this stays out of the totals

A remittance is its **own table**, not a bill and not a bill line. `expense_report` (0542, 0549) reads bills, bill lines, the older bill tables, stock and visit costs, so a separate table is left out by construction, with nothing to remember.

## 1. Who paid: what does the bill point at?

- **A (recommended): a contact.** The Director is already a contact, and money goes to a human, not a login.
- **B: a login.** Lists only people who sign in.
- **C: typed text.** Two spellings become two people and the totals split.

Empty means the shelter paid, which is true of every bill today, so nothing is back-filled. Answer **A / B / C**.

## 2. What state is a bill in?

- **A (recommended): worked out, never typed.** Paid by a person and on no remittance = **owed**; on a remittance = **paid back**; no person = shelter paid.
- **B: a typed status** on the bill. It goes stale the moment the money moves.

Answer **A / B**.

## 3. Part payment

- **A (recommended): whole bills only.** A remittance covers bills in full, one bill is paid by one person or the shelter, and what is not settled this month stays owed. The remittance amount is the sum of its bills.
- **B: part payments**, with a running balance per bill. Every later total then needs explaining.

A refund bill (negative total, `#bdpst`) paid back to the same person counts against what they are owed. Answer **A / B**.

## 4. A settled bill is then corrected or voided

- **A (recommended): refuse** changes to the total or to who paid, and refuse voiding, until the remittance is undone. The refusal names the remittance.
- **B: allow it** and show the difference as owed or over-paid.

Either way a remittance can be undone, with a reason, and is kept rather than deleted. Answer **A / B**.

## 5. The screens

- **A (recommended): one "Owed to people" screen.** Per person, the unpaid bills and their total; tick them, set the date, attach the slip, save. Past remittances listed below.
- **B: A, plus a monthly statement** to print or download for the person.

Answer **A / B**.

## 6. Who pays for things themselves?

- **A: only the Director.** The screen still lists by person (no extra cost), and nothing is built for others.
- **B (recommended until you say otherwise): several people.** Adds a person picker to the screen. The schema is the same either way.

Answer **A / B**.

## Cards (not a question)

| Action | Activity it asks | Carried by |
|---|---|---|
| Set "who paid" on a new bill | `bills.all`, as `save_bill()` does | whatever card enters bills today |
| Change it on a filed bill | `bills.correct`, as `save_bill()` does | the Correct bills card |
| See what is owed, make or undo a remittance, attach the slip | a new activity, `bills.reimburse` | a **new card**, "Repay people" |

The new card carries whatever it needs to do its job (reading the bills it lists, adding the slip), through its own database function, so it does not require the bill-entry card. Buttons are drawn only for that activity. No role is named. Admin sees it through the existing bypass.

## What the schema half (`#stexp` t2) must hold

- `bills.paid_by_contact_id` and `bills.paid_by_user_id` (both nullable, same shelter, at most one set); the remittance names its person the same way.
- A remittance table: person, date, amount, note, undone stamp and reason; each bill carries at most one live remittance.
- A new attachment owner type for the remittance, using the existing `payment_slip` purpose (0542 allows it on `bill` only, so the constraint and `record_attachment()` are widened). One purpose for both, not two that nearly agree.
