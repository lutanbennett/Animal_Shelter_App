# Who paid a bill, and remittances: the schema, and what the app half calls

`#stexp` t2 (migration `0553`). Shape: `2026-12-16-staff-paid-bills-shape.md`. **Nothing here draws a screen; t3 does.**

## Choices made building it
- **Named "remittance"** (`bill_remittances`, `bill_remittance_bills`). Separate tables, so `expense_report`, `expense_month_only` and `expense_less_precise` cannot see one. They were not touched.
- **"A settled bill refuses change" is the shape's option A exactly:** total, payer and voiding. Note, lines (at the same total), supplier and date stay editable. Refusal `bill.repaid`, with the remittance id and date in the error detail.
- **Staff are live rows of `user_roles`** for the shelter. A contact whose email equals a live staff email is left off the list, so that person appears once, as staff.
- **Deleting a payer is refused** (plain foreign keys), so a bill can never silently become "the shelter paid".
- **A remittance that sums below zero is refused**; zero (a bill netted against a refund) is allowed.
- **The Repay people card carries only `bills.reimburse`.** It cannot read the bills table or bill photos; its functions return what the screen lists.
- **`/bills/owed` is a placeholder page**, so the card has something to open. Nobody holds the card; Admin sees its tile.

## Specification for the app half (t3)

**Activities.** `bills.reimburse` (new; card `repay_people`, opens `/bills/owed`, route entry exists). Recording who paid asks `bills.all` on a new bill and also `bills.correct` on a filed one, because it goes through `save_bill()`.

**Columns.** `bills.paid_by_contact_id`, `bills.paid_by_user_id` (at most one; both null = the shelter paid).

**`save_bill(p_bill, p_lines)`** takes `paid_by_contact_id` and `paid_by_user_id` in `p_bill`. **Send neither key and the payer is left as it is. Send either and both are set from the payload**, so to change payer send both (null for the other). New refusals: `bill.repaid`, `bill.payer_unknown`.

**Functions** (all `rpc`):
| Function | Asks | Returns |
|---|---|---|
| `bill_payees()` | `bills.all` or `bills.reimburse` | `payee_kind` ('user'/'contact'), `payee_id`, `name`, `is_current`. Offer only `is_current`; the rest are there to label old bills. |
| `bills_owed()` | `bills.reimburse` | `payee_kind, payee_id, payee_name, bill_id, bill_date, bill_period, amount, supplier_name, note` |
| `bill_remittance_list()` | `bills.reimburse` | `id, payee_kind, payee_id, payee_name, paid_on, amount, note, undone_at, undo_reason, bills` (jsonb: `bill_id, bill_date, bill_period, amount, supplier_name, note`), `slip_count` |
| `remit_bills(p_bill_ids, p_user_id, p_contact_id, p_paid_on, p_note, p_expected)` | `bills.reimburse` | new remittance id. Exactly one of user/contact. Send `p_expected` = the total shown. |
| `undo_bill_remittance(p_id, p_reason)` | `bills.reimburse` | true, or false if already undone. The reason is required. |

`remit_bills` refusals: `remittance.not_allowed`, `payee_needed`, `bills_needed`, `bill_not_owed_to_payee`, `bill_already_repaid`, `nothing_owed`, `total_changed`, `reason_needed` (undo).

**The slip.** `record_attachment('bill_remittance', <id>, <drive file>, ..., p_purpose => 'payment_slip')`, after `remit_bills` returns the id (the screen can still choose the file first). Only `payment_slip` is accepted, and not on an undone one (`attachment.remittance_not_found`). Attachments policies let `bills.reimburse` read, add and remove them. t3 needs the Drive upload route and folder for this owner type.

**Showing "repaid" on a bill:** `bill_remittance_bills` (`bill_id`, `remittance_id`, `amount`, `undone`) and `bill_remittances` are readable by `bills.all` or `bills.reimburse`.

**t3 also owes:** i18n for every refusal key above, the manual topic (then delete the record in `docs/cards-without-topic.json`), the release note, and replacing the placeholder page.
