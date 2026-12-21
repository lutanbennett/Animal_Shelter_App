# Reading an emailed document's body text (#nodoc t44) - investigation

Lutan, 2026-12-19: use the optional ending text of an email to enrich the data (a sender's phone number for the supplier, an explanation of the products). This is the investigation he asked for, not a build. Worked from the code and decision files; no production reads. Nothing here names a real sender or text.

## 1. What we keep today: the body is thrown away
Path: Cloudflare Email Routing -> Worker `email()` (`worker/bills-email.mjs`) -> `POST /api/bills/email` or `/api/medical/email`, which parse the raw message with postal-mime.
- **Kept:** each acceptable attachment (on the shelter's Drive, or held), and on its card: From (claimed), subject, sent date, Message-ID key, and for bills the signed-sender result and auth headers. The bills route also records refusals (sender, subject, reason).
- **Thrown away:** the body (plain text and HTML), the `.eml`, every other header, and the To-line beyond the envelope. The routes never read `parsed.text` or `parsed.html`. `2026-12-15-bills-by-email.md` says this was on purpose: a mailbox anyone can write to receives things nobody meant to send, and the body is where most of that is.
- **A mail with no attachment** files nothing; only a refusal row is written (subject, no body). So a message that is only text, such as a phone number, is lost today.
- **Dev rows:** not inspected, since there is no body column to look in.

**Keeping the body is the step that makes everything later possible, and it is small.** Nothing can be proposed from, or re-read by a better model, text we never stored.

## 2. What the text could fill (all proposals, none written silently)
| Text says | Could fill | Needs a person? |
|---|---|---|
| A phone, LINE or email in a signature | supplier phone, line_id, email (`suppliers`) | Yes. Propose beside the existing value, never overwrite. Which supplier is known only when the signed domain matched (`email_sender_check = matched`). |
| An explanation of the products or the invoice | note on the Bills card, or supplier notes | Yes. Show the text; a person copies what is wanted. |
| A resident's name or case in a vet's covering note | link or hint on the medical inbox row | Yes. Names can be ambiguous. |
| Visit date, amounts, "this replaces the earlier bill" | hints for the visit or bill match | Yes. The last 10% is a question, not a guess. |
| Greetings, signatures, quoted earlier mail, advertising | nothing | n/a. This is the noise; reliability depends on stripping it. |

Reliably readable without a model: only the plain text itself and simple patterns (a phone-number shape). Everything else needs the model that does not exist here yet (`#z04wr`), so the design must keep the original text and stay re-runnable.

## 3. Options for a first build
- **A. Keep the body, show it. RECOMMENDED.** Store the plain-text body (capped, say 20 KB) on the card, show it on the Bills and Medical inbox rows, and keep one body per message, written once. No reading or proposing yet. About 1 stream. **Needs a database change** (one column on `bills_inbox` and `medical_inbox`). Also stores body-only mail as a refusal's text so a phone-number-only mail is not lost.
- **B. A + propose supplier contact details.** On top of A, find phone/LINE/email shapes in a matched supplier's mail and show "Add this number to <supplier>?" with Accept or Ignore, never overwriting a value. About 2 streams total. Needs the same change plus a small proposals table.
- **C. A + a model reads it.** Waits for the local model (`#z04wr`) and a quiet PC. 3+ streams; do after A has gathered real mail.

**Recommendation: A**, answerable in one word: **"A"**, "B" or "C". Privacy: the body is personal text in a public-repo project's database only, never in git; keep it per shelter under the existing row access.

## What was not done
No code change: any storage of mail is not trivial or plainly safe, and needs a migration.

## Built, 2026-12-21: option A (Lutan answered "A", #nodoc t54)
- Schema `0594`: nullable `email_body` on `bills_inbox`, `medical_inbox` and both refusal tables. Routes write `postal-mime`'s `parsed.text` through `capEmailBody` (`src/lib/holding/email-body.ts`, trimmed, 20,000 characters, NULs dropped).
- **Once per message:** the first card made carries it, later cards of the same message get null; a message that makes no card (no attachment, all refused) puts it on its refusal row instead. Never updated after the insert.
- **Not covered, on purpose:** while Drive is disconnected the attachment is held (`held_files`) and the card made later by `drain-held.ts` has no body, because the held row does not carry it. Carrying it through is a small follow-up, not option A's promise.
- **Shown read-only** (`EmailBodyText`, a folded "What the email said"): Bills card only when the login holds the card that gates the card's other actions (`bills.all`, the same `reviews` flag), Bills refusal list (already `bills.all` only), Medical document page and refusal list (page already requires `medical.triage`). The text is never copied into supplier or any other field (that is option B).
