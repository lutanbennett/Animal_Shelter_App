# Bills by email (#vmail t3)

Lutan, 2026-12-15 (planner's chat): the shape is **WORKER**; the per-shelter address is **`bills.<shelter>@cooperjaidee.org`**; a shelter with its own domain **forwards** `bills@theirdomain` to it. This file records what was built on that and the three things the brief left to judgement.

## What it does
Cloudflare Email Routing hands a message to the Worker's `email()` handler (`worker/bills-email.mjs`). The handler only works out the shelter from the address, checks the size, and sends the raw message to `POST /api/bills/email` (the Pi, through the Worker's normal origin path) with the shelter id in `x-shelter-id`. The route parses it (postal-mime, on the Pi, which has no CPU cap), and for each PDF or photo attachment makes **one Bills inbox card** (`source = 'email'`, sender, subject, sent date, Message-ID) with the file on Drive, the way the bulk loader and the Bills page's "Add bills" make them. **It creates no bill and finalises nothing.**

## 1. Where the per-shelter token lives
In **`shelters.key`**. Read before asserting: the column is `unique`, with `check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$')` (0382), so it is lower-case letters, digits and single hyphens: **safe in an address local part, and no dot**, so `bills.<key>@` is unambiguous. `shelterKeyFromAddress` accepts exactly that shape and nothing else.
**What happens when a key changes:** the old address stops working (mail to it is rejected with a bounce, so the sender sees it) and a new Cloudflare rule is needed for the new one. A key is set when a shelter is created and is not edited in any screen today, so this is rare; if renaming is ever built it must say so. Cards already filed are unaffected (they hold the shelter id, not the key).
The Worker does not hard-code either Lanna domain: the domain is whatever the Cloudflare rule is on.

## 2. What happens to unfileable mail
Never silent. Three tiers:
- **Cannot reach a shelter** (address not of the `bills.<key>` shape, no such shelter, over ~16 MB raw, app not answering): the Worker **rejects the message**, so the **sender gets a bounce** with a plain reason. Nothing is stored (there is no shelter to store it under).
- **Reached a shelter but nothing could be filed** (no attachment, a type the inbox does not accept, an attachment over 15 MB, an unreadable message): a row in **`bills_email_refusals`** (sender, subject, size, reason in plain words). It shows on **/bills as "Emails that could not be filed"**, drawn only when the login holds **`bills.all`** (the same activity the table's policy and the Dismiss action ask), with a Dismiss button. A message where some attachments filed and some did not files the good ones **and** records the refused ones.
- Small inline pictures (< 20 KB, signature logos) are skipped without a trace; they are not invoices.

## 3. Choices
- **One door:** the route writes the same two rows the loader writes (a `bills_inbox` card and an `attachments` row, owner `bill_inbox`), uploading to the shelter's own Drive through `DriveClient` (credentials follow `x-shelter-id`). `record_attachment()` asks `has_permission()`, and mail has no login, so it is not used.
- **Idempotent** (`#obvst.t2`): a card's key is `<Message-ID>#<n>` under a unique index `(shelter_id, email_message_id)`. Cloudflare retrying or a sender resending the same message adds nothing.
- **Sender is recorded, not trusted.** `email_from` is the claimed From. This build does **not** gate on SPF/DKIM/DMARC or a supplier-domain list (`#vmail` t2's "fast lane" idea): nothing it files is a bill, a person reviews every card, and the card says "By email from X". The domain list and the SPF/DKIM read are a follow-up (task t4).
- **Original kept:** the attachment is kept as sent on Drive, with sender, subject and date on the card. The `.eml` itself and the body text are **not** kept (a decision on purpose: a mailbox anyone can write to receives things nobody meant to send; the body is where that mostly lives).
- **Migration 0543:** `bills_inbox.taken_by` becomes nullable, legal only for an email card (`bills_inbox_taker_check`); an app card still always has a taker. Four columns say where a card came from; none decides access.
- **Size:** the app's body cap is 16 MB (`MAX_UPLOAD_BODY_BYTES`), email attachments are base64, so about **11 MB of attachment** is the real ceiling. Cloudflare's own cap is 25 MiB. Larger is bounced with that figure in the message.
- **Service role:** the route and the Worker lookup are recorded in `docs/service-role-sites-registry.json` and `docs/hard-coded-security-registry.json`. The route is bearer-keyed like the staged sweep; it grants a login nothing.
- **Never touched:** the `lannacare.org` catch-all to Lutan's Gmail. A specific address rule matches before it.
