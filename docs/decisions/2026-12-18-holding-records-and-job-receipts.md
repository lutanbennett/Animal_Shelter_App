# Holding a record's file and a job's receipt (#emhld t7, t13)

2026-12-18. Migration `0572_held_files_record_and_job.sql`, harness `supabase/harness/0572_held_files_record_and_job_harness.sql`.
Code: `app-holding.ts` (`holdRecordUpload`, a job on `holdBillUpload`), `email-holding.ts`, `drain-held.ts` (`fileRecordPage`),
`api/clinic-visits/[id]/report`, `api/bills/new`, `ReportSection`, `MaintenanceBills`.

## Step zero: which uploads are still greyed out while disconnected
Held since t6: only the Bills inbox ("Add bills", "A bill or receipt" in Add a file). Everything else that reads `photoStorage()` stays greyed:
website and shop photos, gallery, logo, hero, donation channels (public site, not records); adopter and website update forms (no staff login);
resident photos and videos, blood test, procedure and maintenance photos (record-attached, but each carries approval, profile-photo or Medical-folder
rules that `record_attachment()` applies as the login); bill form photos on a bill that already exists; the clinic visit report; a maintenance receipt.

**Taken:** the clinic visit's doctor's report (the record-attached upload with the simplest rule: one card, one folder, no approval, no profile
effect) and the maintenance receipt in its record-only form (t13). **Left, and why:** resident photos/videos (approval and profile rules, and
videos are t8's size question), blood tests and procedures (a held file there needs the same shape and a card check each; same pattern, a task of
their own, `t16`), a bill form's photo (the bill row exists and its photo could simply be re-added; holding it would need a bill-attachment owner).

## The shape (0572)
- `held_files.record_owner_type` / `record_owner_id` / `record_date` / `record_note`: which record a held page completes. A check ties
  `inbox = 'record'` to having an owner and nothing else may have one. Only `clinic_visit` is known; the next record type adds to the check.
- `held_files.maintenance_id`: a receipt's job, bills only. The drain's `bills_inbox` insert carries it, as `/api/bills/new?job=` does live.
- `record_files_waiting(type, id)` returns a number for the record page. It asks `has_permission('medical.visits', 'read')` directly (the hard-coded-security check wants a definer function to call it itself; it is what `bill_owner_can` resolves to), the read check the
  record's own attachments ask (`medical.visits`), and counts only the served shelter's rows. Admin passes through `has_permission()` as everywhere.
  Held rows still have no grant for any login; the number is all the page gets.

## The drain
A `record` row is filed where the live route files it (the resident's Photos/Medical folder, by report date) and recorded as the visit's report
attachment **under the held row's own id**, so a retry meets it. It does not go through `record_attachment()`, which asks the login; the card was
asked when the file was taken. It checks only that the visit is still the shelter's; if it is gone the row keeps waiting with `last_error`.

## Choices
- Buttons: the report's controls were already drawn only for `medical.visits` edit, and still are; holding only widens "usable" to "usable or
  holding". A maintenance receipt is held only in the record-only form (`recordsOnly`); entering a full bill is unchanged (its photo goes to a bill that
  already exists).
- A held receipt loses the amount and note typed with it (the card does not exist until the drain). The message says so.
- Several photos of one held receipt become several cards on arrival (the first live photo makes the card, the rest are pages of it; held ones cannot
  share one before it exists). Noted, not fixed.

## Not proved by a harness
The drain's Drive and attachment work is the real path, driven on dev (see the test plan). The migration's rules are in the harness.
