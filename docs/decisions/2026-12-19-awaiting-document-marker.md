# The "awaiting its document" marker (database half) and the blood test lock (#nodoc t38, t40; migration 0577)

Lutan, 2026-12-19 (the 33 rules on `nodoc.t37`): *"Remove the lock, this is another constraint of the system which will stop operations."*
He also chose MARKED, not required, for six record types, and one list over all of them (t45).

## Derived or stored: DERIVED, in one view
`records_awaiting_document` (security_invoker) reads the absence of a file. No flag column on any table. Reasons: the mark clears the
moment the file arrives and cannot go stale; a stored flag would need six writers kept in step, and an imported row would carry a
flag nobody set; it is the donation receipt's own precedent ("not on Drive" is read from a null `drive_file_id`). It blocks nothing:
no constraint or trigger reads it. One query across types, because every type is one `select` arm with the same columns.

Columns: `shelter_id, record_type, record_id, record_date, amount, resident_id, subject, search_text`.
Types: `bill_typed`, `bill_delivery` (a line names a stock delivery), `bill_maintenance` (a line names a job), `blood_test`,
`clinic_visit`, `resident_photo`. `records_awaiting_document_counts` gives `awaiting` and `oldest` per shelter and type.

## Not marked (each is a branch of the view, each proved in `supabase/harness/0577_records_awaiting_document_harness.sql`)
- a voided bill; a bill whose invoice is on a visit its lines name (any `bill` or `retired_bill` file on the visit)
- a visit that is cancelled, archived or booked for a later day (date compared in Asia/Bangkok); a visit whose own report/bill file exists, or which a live bill with a file names
- anything whose file waits in `held_files` (Drive disconnected): a visit with a held page, a bill naming a visit or job with a held file
- a resident who is deceased or adopted. A resident with a `profile_photo_drive_file_id` is not marked.
- a bill from a photo or email is never marked: it cannot exist without its file (`/api/bills/new`).
Judgement calls: a blood test is satisfied by any file on it, and a lab report kept only on its visit does NOT satisfy it.

## Access: the cards that already read each record
No role, no new card. The view is `security_invoker`, so each arm is filtered by the select policy of its own table (`bills.all`, blood
tests, visits, residents) and the file test by the attachments policy. Proved with a login holding exactly `bills.all` (sees bills, no
blood tests), exactly `medical.blood_tests` (the reverse), no card (none), and another shelter's header (none). `held_files` is read
by no login, so `record_file_is_held()` (security definer, owned by `rls_definer`, gated on one of the cards that read those records)
answers only a boolean. **Consequence for the app half: the service role reads the view with no login, so `has_permission` is false
there and held files are not seen. Read the list with the user's own client.**

## t40: the lock
`enforce_deceased_lock_attachment()` (0026, never restated) now lets an INSERT of a `blood_test` file through. Editing or removing such
a file, and every write on any other owner's file, stays refused (proved: edit, delete and a resident file on a deceased resident are
refused). Changed together: `BloodTestForm.tsx` (always shows the file picker; `closedRecord` prop removed), `blood-tests/new/page.tsx`,
`api/blood-tests/[id]/attachments/route.ts` (409 removed), `api/uploads/[id]/attach/route.ts` (409 kept for visits only; the upload
centre's blood work path would otherwise have kept the lock). `lateResultNoFiles` removed from both dictionaries. Procedure and
visit routes keep their deceased 409.

## The app half, specified for t45 and the badge (NOT built)
- Read `records_awaiting_document` with the signed-in client. Order by `record_date` ascending (oldest first). Filters: `record_type`
  (a bill filter = `like 'bill%'`, the second customer `#bphfl t6`), date range on `record_date`; search `ilike` on `search_text`
  (supplier, animal name, amount, resident code). Page by `record_date, record_id`.
- Count for the review hub: `select awaiting from records_awaiting_document_counts` (already per shelter and type, already card-filtered).
- Activity per type, so a row's link or button is drawn only if its action will work: bills `bills.all` (read) to open, `bills.correct`/attach
  as the bill's own page asks; blood test `medical.blood_tests` edit to attach; visit `medical.visits` edit to add a report; resident photo
  `photos.add` as the photo uploader asks (read from its route, not guessed). A row the login can read but not act on shows no button.
- No Home count, per Lutan.

## Open question (deliverable 12): about a thousand historic bills loaded with no photo
Every one is `bill_typed` and marked on the day it lands, so the list opens at ~1,000+ rows and the real chasing queue is buried; the
count stops meaning anything. Options: (A) **recommended**: stamp imported rows as history so they are not marked. That needs one column
or a loader flag, e.g. `bills.imported_at`, and the view excludes rows where it is set; recent bills stay chaseable. (B) mark them all
and rely on the date filter (oldest first puts the worst of them at the top, the opposite of useful). (C) mark them but add an
"imported" record_type so the filter hides them by default. The survey said "imported history is exempt from the mark". The choice, and
whether history stays chaseable if a paper file ever turns up, is Lutan's. Not built.
