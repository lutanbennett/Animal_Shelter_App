# A read lab report keeps its text (#kbase)

Follows `2026-12-08-drive-ai-terms-rules.md` (extract from a local copy, write to Postgres) and
`2026-12-08-blood-work-local-staging.md` (the local copy is deleted once loaded or parked, so anything not written then
is gone).

## Shape

- **A table of its own, `lab_report_reads` (0505), one row per read.** Not a column on `attachments`: one report makes
  several blood tests and so several attachments of the same file, and a parked report has no attachment at all.
- **Not one row per field.** The read is written once and whole: `read_text` (every word), `read_fields` (what the
  model first took from it) and `saved_fields` (what was written to the records). Both field sets are flat
  (`resident`, `date`, `clinic`, `test:<type>`), and the view `lab_report_read_changes` gives one row per field with
  `changed`. "Which fields do people change?" is `select field, count(*) from lab_report_read_changes where changed`.
- **Written once.** Logins hold select and insert only, by the same card activity as blood tests
  (`medical.blood_tests`). No audit trigger, so the text is not copied into the audit log.
- **`load` refuses a plan with no `read`; `park` needs `--read` or says `--unreadable`.**

## What the difference does and does not mean

- It is the model's first answer against what was saved. It shows a correction only if the session leaves `fields` as
  first read; the skill says so, and nothing can enforce it.
- **An unchanged field is not a confirmed one.** The person is shown resident, date, visit and panels before a live
  load, not each results summary. On test nobody is shown anything.
- A later edit to a blood test in the app is not reflected here.

## Not searchable

No text index, no embedding, nothing reads it. Rule 1 of the Drive AI rules forbids putting extracted Drive text in a
search index until Google's Addendum has been read (still unread).

## Found while building: `load` had been failing on every report

`shelter_id` became required (0397) and the script writes through the Management API, which sends no shelter, so the
first insert was refused. Reproduced on dev before changing anything. `load` and `park` now set the shelter for their
transaction. Resident codes are per shelter, so `load` also looks only in the configured shelter and refuses an
ambiguous code. **Not fixed:** `create-clinic` and `create-type` insert without a shelter too, and `lookup` lists
every shelter's residents, clinics and types.

## The lessons file

Looked at 2026-12-09, contents not opened. It sits in the OneDrive folder, carries the cloud-file reparse point, the
shell reports it as a OneDrive placeholder with its content present (`FilePlaceholderStatus` 14,
`StorageProviderState` 2) and OneDrive was running. So it is not confined to this PC: **that half is closed and the
file stays where it is.** It is in none of the project's own backups. Not checked: the copy on the OneDrive website,
and how far back its version history goes.

## Not proven

No real report has been through this (none have arrived since October). Proven with an invented one on dev, with Drive
faked in-process. Production needs 0505 applied with the next release; until then a live `load` fails (as it did
already).
