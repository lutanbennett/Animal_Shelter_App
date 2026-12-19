# Remember a slip payee when it is attached (#bphfl t15, t17)

- **Where:** the slip card in the Bills inbox. After choosing a bill, a checkbox "Also remember <payee> as a name for <supplier>" is drawn only when the slip has a typed payee, the bill has a supplier, the name is not already held for that supplier (case and spaces folded), and the login holds suppliers.directory at edit (Lutan, 2026-12-19: offer it only to that card; a confirmer without it attaches and sees no step).
- **Order and failure:** the attach runs first; remembering is a second, separate write. A refusal never undoes the attach: the person is told in plain words (not allowed, recorded as a payment processor, or failed). The same activity is asked again in the server action; the insert policy of 0573 asks it too.
- **Insert only:** source "learned", is_processor false, the bill supplier. A duplicate (23505) counts as already remembered. No update, no delete, so a typed row is never touched. No migration.
- **Audit:** supplier_payees now has an audit label (en/th), as the recent-changes note asked.
- **Open question answered (deliverable 7):** a slip marked from email arrives with NO payee (the email route records none). The slip view showed no way to type one, so the offer could never be reached from email; the slip view now shows the payee box when none is held, and saving it re-marks the card (mark_bill_card_slip accepts that).
- **t17:** an email with "slip" in the subject and a PNG was posted to /api/bills/email on dev (200, filed 1), and read back in /bills in the Payment slips list, marked as a slip with no payee.
- **Not done:** matching a slip to a bill from the learned names (t6, t16).
