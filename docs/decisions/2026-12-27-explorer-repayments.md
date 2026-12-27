# Report explorer: repayments to people as the twelfth subject (#xprpt t5)

**Step zero.** Last subject was utility readings (0642, 7e6801c42); no `repayments` subject in `spec.ts` on main. Migration `0644` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0642).

**Why this one.** Bills and expenses epic first, as the brief preferred: `bill_remittances` (money sent to a person who paid a bill from their own money, 0553) is a table people ask about and no explorer subject covered it. Bill lines by account were not chosen: `expenses` already groups lines by bill type and supplier.

**Approved list** (one row per remittance):
- Activity asked first: `bills.reimburse` (read), 42501 naming it. It is what `/bills/owed` and `remit_bills()` ask. The table's select policy also lets `bills.all` read, but the subject asks the narrower card. No new card.
- Metrics: `repayments` (count), `repaid` (baht, the remittance amount), bucketed on `paid_on`.
- Dimensions and filters: `payee_type` (Contact or Staff sign-in), `status` (Repaid or Undone), `bills_covered` (No bills, One bill, Several bills). Anything else raises 22023.
- Payee names, notes and undo reasons are never selected. A repayment is a reconciliation, not an expense, so it is a subject of its own and is never added into `expenses`.
- Drawer rows link to `/bills/owed#repayment-<id>` only for a login holding `bills.reimburse` (new `links.reimburse`).

**For the card list, not edited here (explorer-cards owns routes.ts).** `/management/explorer`'s `anyOf` in `src/lib/permissions/routes.ts` does not include `bills.reimburse`, so a login holding only that card cannot open the page and will not see this subject. One entry `{ activity: "bills.reimburse" }` is needed.

Proof: `supabase/harness/report_explorer_repayments.sql` (rolled back; proves nothing about anon). Dev figures below in the PR. #xprpt t5 stays open.
