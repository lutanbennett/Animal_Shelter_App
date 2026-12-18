# Holding in-app uploads while Drive is disconnected (#emhld t6)

2026-12-18. Code: `src/lib/holding/app-holding.ts` over #2473's `holdAttachment`, `/api/bills/new`, the Bills page and the upload
centre's sheet. No migration.

- **Only files bound for the Bills inbox are held**: "Add bills" on the Bills page and "A bill or receipt" in Add a file. There is no
  in-app upload into the Medical inbox. While holding, the sheet offers only that type and uses the bill's own route (no staged copy,
  so no `document_uploads` row: it needs a Drive file id there is not yet).
- **Order in the route:** the inbox row is made as the login first, so the database has agreed before anything is kept with the
  service role; it is removed again, as on any failed upload.
- **A maintenance job's receipt is not held** (t13): the card carries the job, and `held_files` has nowhere to keep it.
- **Controls:** `photoStorage()` now answers `holding` too (disconnected, platform settings present, under 7 days). Only a notice with
  `holds` speaks of holding; every other uploader stays greyed. Where the platform settings are missing (test, UAT) nothing changes.
- **A full holding area** is not predicted by the screen; the upload is refused with the `held_files.full` sentence.
- A successful bill upload now calls `mark_drive_connected`.

## For the drain (t3)
An in-app row has `inbox = 'bills'`, `uploaded_by` set and no sender or message id. Its card must be `source = 'app'` with
`taken_by = uploaded_by`.
