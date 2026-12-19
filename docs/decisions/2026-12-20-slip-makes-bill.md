# A person can make a bill from a slip that matches nothing (#slgap t4)

2026-12-20, migration 0582. Lutan confirmed on 2026-12-19, asked directly, that both rulings stand together: a payment slip never becomes a bill on its own (0574, "payments are subordinate to bills"), and a person may deliberately make one from a slip that matches nothing.

- **The 0574 trigger is untouched.** `bills_inbox_slip_never_a_bill` still refuses `bill_id` on a slip unless `app.slip_attach` names that card, so `finalise_bill_card()` on a slip still fails. The new `make_bill_from_slip(card, bill, lines)` is its own function and sets `app.slip_attach` for that one update, as `attach_slip_to_bill()` does.
- **One transaction, no copy of `save_bill`.** It calls `save_bill()`, moves the card's files onto the bill as `payment_slip`, stamps the card. Any failure rolls all of it back. It asks `bills.all`, which is what `save_bill` and `attach_slip_to_bill` both ask. It runs as `rls_definer` and reads the card with `shelter_id = current_shelter_id()`.
- **Two presses make one bill.** The second finds the card already stamped and is refused `bill.card_done` ("That receipt has already been dealt with").
- **The form is the ordinary bill form**, opened over the slip with its amount and date filled in (`BillForm` takes `fromSlip`, which only changes which RPC `writeBill` calls). A person, or later a model, fills the same form; there is no form of its own.
- **Duplicate warning warns, never refuses.** It compares the slip's amount with bills of the same amount dated within 7 days of the slip's date, among the 150 newest bills the page already reads. A slip with no amount has nothing to compare, so no bill is offered as a duplicate. Each match offers Attach to this one.
- **Slips that must never become bills** (staff pay, personal payments, lump reimbursements, a `bill_remittance`, 0553) are decided by the person; the screen says so in one sentence. No automatic sorting: that is `#slgap` t3.
- **The new bill has no `no_invoice_reason`** (the function strips the key), so it reads as waiting for its invoice (0577, purpose `bill` only).
- Proof: `scripts/prove-make-bill-from-slip.mjs` (rolled back, run with the shelter header and `role authenticated`). Not covered by it: claim 6 accepts either `bill.card_done` or `bill.save_not_allowed` for another shelter's card, because which one fires depends on how the caller's cards resolve on a shelter they hold none on.
- Bulk making of bills from many slips still needs `#slgap` t1 (reading the slips); this one-at-a-time path does not.
