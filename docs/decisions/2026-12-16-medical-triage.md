# medical@: the queue, the card, and switching it on (`#mdocs` t3, `#vmail` t5)

**This is the MANUAL first version, built at Lutan's request.** Nothing is read off a document; a person says what it is and types the values. No model is built. The Director was told this waits for recognition; telling her otherwise is Lutan's.

## What it does
- The Worker's `email()` handler takes `medical.<key>@` (any domain) and bare `medical@` / `bills@` (the domain is looked up in `shelter_hosts`, so `bills@lannacareforanimals.org` works with no migration). A domain mapped to no shelter bounces.
- `POST /api/medical/email` keeps each PDF or photo as one `medical_inbox` row (`<Message-ID>#<n>`), file on Drive under `Medical inbox/<yyyy-mm>`. Mail it cannot keep goes to `medical_email_refusals`, its own table so bills staff never see it.
- `/medical/triage`, oldest first: choose vet bill, blood test, procedure result or vet report, and the resident. Only a vet bill may be "not about one animal". Or set it aside (the file is kept).
- Filing uses the existing paths under the login's own policies: a vet bill becomes an unpriced `bills_inbox` card; blood tests and procedures are rows with the file attached by `record_attachment()`; a vet report is a visit plus a `purpose='report'` attachment, decided by `scripts/lib/visit-report-file.mjs` (imported, not copied).

## The card
`medical_triage` (activity `medical.triage`, migration 0547), **held by no role** (`#mdocs` t2). Because filing writes real records, the card also gives: blood tests, procedures, clinic visits (read and edit), book a visit, record a receipt, clinic list (read), resident records (read). **Whoever the Director gives it to gets all of those.** Found by driving a login holding only this card: without clinic-list read and "book a visit" a new visit could not be made.

## Judgement calls
- A blood test or procedure may be linked to a visit that day or the day before; never automatically.
- No new procedure type can be added from the queue, and notes carry no resident tags.
- The same report twice is recognised by the file's hash in the attachment caption, as the folder loader does.
- The release note is Admin-only and says delivery is not switched on; the shelter-facing note goes with the switch-on.

## Switching it on in production (Lutan)
1. Release and deploy as usual (migration 0547, the app, the Pi and the production Worker `lanna-animal-care`). **Deploy before step 2**, or mail bounces.
2. Cloudflare, `lannacareforanimals.org`, Email, Email Routing, Routing rules, Create address: `medical`, action **Send to a Worker**, Worker `lanna-animal-care`. Then the same for `bills`.
3. Send one real message to `medical@lannacareforanimals.org`, check it appears under Medical emails, set it aside.
4. Give the `medical_triage` card (Settings, Who does what) to whoever the Director chooses. Admin already sees it.
