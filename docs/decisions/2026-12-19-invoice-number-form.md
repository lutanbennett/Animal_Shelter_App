# 2026-12-19: the invoice number in the app (`#invno` t2, t3)

Spec: `2026-12-19-invoice-number-schema.md`. No migration.

## Where the field is, and where it is not

- **The bill form** (`BillForm`) is the one door that shows it: All bills (enter and Change) and the Bills inbox review, which renders the same form. It sends `invoice_number` in `p_bill`, trimmed; blank clears (new bill: null).
- **Doors that do not show it omit the key** (`BillInput.invoiceNumber` undefined, so `writeBill` adds nothing): `addJobBill` (maintenance receipt, `src/app/maintenance/bills-actions.ts`). No other caller of `writeBill`/`save_bill` exists in `src/` outside the importer (not mine). An edit can never wipe a number from a door that cannot see it.
- **The slip path** (`attachSlip`) attaches a slip to a bill that already exists and never creates or edits one, so it has nothing to capture; the number is entered on the bill itself.
- **Optional, never a condition on saving.** Blank is ordinary.

## Repeat warning

`findRepeatInvoice` (`bills/list/actions.ts`): same supplier, same trimmed number, not this bill, not voided. Needs a supplier and a number. Shown with the existing `LookalikeWarning` (a `repeatOfInvoice` prop swaps the wording); "record it" still saves. Runs on edit as well as create (excluding the bill itself). Exact match, so it uses the index.

## Find

There was no search on All bills. Added `?q=` on `/bills/list`: `ilike` on `invoice_number`, partial, either case, trimmed, `%`/`_`/`\` escaped. It queries `bills` through the login's own session, so it shows only what the login can already read. Within the usual 100 newest results, so a very old number still returns because the filter is applied before the limit.

## Typed versus read off a document

Still not recorded (see the schema decision: one provenance record per bill per field is the recommendation, not built). Nothing extracts the number yet, so every value today is typed.

## Cards

The field and search sit on a page that asks `bills.all`; the repeat query asks `bills.all`; saving asks what `save_bill` asks. No new activity.

## Found, not done

The Excel export (`/bills/export`) does not include the number. For the planner to file.
