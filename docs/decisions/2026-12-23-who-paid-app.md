# #whopd t2-t4: Who paid is a short list, and "I paid for this" (the app half)

Schema: `2026-12-23-who-paid-schema.md` (`0615`). **No migration here.**

## Choices
- **t2 is done in app code, not in `bill_payees()`.** The function still returns everyone, so the bills list and Repay people keep naming people who are switched off. `src/lib/bills/pay-settings.ts` (`loadPayees`) reads the two settings (`login_pay_settings`, `contacts.can_pay_for_things`) and marks anyone off as not current. `PayerSelect` already showed a not-current person only on a bill that names them, so a bill keeps its payer. A sign-in with no row reads as off. This is the same list on the bill form and the maintenance job's bill form. Two people with one name show their emails (`PayerSelect`); a sign-in's email comes from `app_users` where the login may read it.
- **t3.** A contact: a tick on the contact's page, drawn for a login holding `contacts.directory`, which is the activity `setContactCanPay` asks (as `updateContact` does). A sign-in: a tick on each row of Settings → Security, an Admin-only screen; `setCanPayForThings` asks the same Admin check as every action there and writes `login_pay_settings` with the acting shelter named. The setting only chooses who is listed; it grants nothing.
- **t4: the remembered choice lives in the browser** (`src/lib/bills/paid-memory.ts`), not the database, so no migration. It pre-fills a tick that is always drawn in plain sight, with "Recorded as money the shelter owes you" beside it when ticked. Cost: it is per browser, not per person across devices.
  - **Bill form:** ticking sets the payer to the signed-in person. Offered only to someone the Who paid list offers. A filed bill, or a card that already says who paid, is not pre-filled.
  - **Receipt photo screen** (the Add a file sheet and Add bills on the Bills page, and the staged path): stores `bills_inbox.paid_by_taker`; the card's bill form then starts with `taken_by` as payer. Shown to everyone who can add a receipt, because a recorder with only `bills.record` cannot read the payee list.

## Not covered
- A maintenance job's own receipt button (`/api/bills/bill_inbox/<card>`) has no tick.
- The Thai wording is mine; worth a read by a Thai speaker.
