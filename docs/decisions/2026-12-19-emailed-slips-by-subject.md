# Emailed payment slips are recognised by a word in the subject (#bphfl t12)

Nothing in the app reads a file's contents yet, so "recognised" cannot mean reading the slip. The handler knows, per message: sender (From and the
server-verified domain), the to-address, the subject, the attachments' names and types. **Chosen: the subject.** A message whose subject contains the word
`slip` / `slips` (whole word) or `สลิป`, from a sender that is **not** a recorded supplier domain, files its cards with `is_slip = true`
(`looksLikeSlip`, `src/lib/bills/email-intake.ts`; the held-then-drained path in `drain-held.ts` re-derives it from the stored subject, so no column on `held_files` and no migration).
"packing/pay/delivery/credit/pick/deposit slip" are excluded. The card still WAITS: attaching needs a person with `bills.all` (`attach_slip_to_bill`); a wrong guess is one press, "Not a slip".

Why this one: no new table, no new mail rule, no Cloudflare step for Lutan, and it works from a phone forward (the sender edits the subject).

Not chosen:
- **A separate address (slips@).** Cleaner, no guessing, but needs a Cloudflare Email Routing rule per shelter and a second `intakeAddress` kind. Best upgrade once the mail rules leave TEST (#vmail t8).
- **Sender is a recorded payer.** Needs a table of payers (none exists; t15 is the payee-card question and waits on Lutan). Not built.

Direct `is_slip` on insert (not the RPC): the RPC asks a signed-in login's shelter; this handler runs as the service role and already writes the card's other columns directly. The never-a-bill trigger still guards the card.

## Duplicates (deliverable 3)
Without reading the image there is no payee and no transaction reference, so no key. A duplicate check needs the reference printed on the slip (extraction, #z04wr) stored on the card; then the second arrival attaches to what the first recorded (#obvst.t2). Today the only dedupe is the message id. No key invented.

## Left (t12)
The matcher hook: when t6's ladder exists, call it on arrival for a marked slip to propose (never apply) a bill. Production mail rules still point at TEST.
