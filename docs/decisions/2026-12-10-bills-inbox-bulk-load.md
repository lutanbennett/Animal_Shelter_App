# Bills import: raised caps, and a bulk path from a Drive folder into the Bills inbox (`#blimp` tasks 1-2)

Step zero (2026-12-10): the importer exists (`src/app/bills/import/`), it already joins a photo to a row by `photo_filename`, and the caps were still 500 rows / 1,000,000 bytes. Nothing put photos into the inbox in bulk. Both gaps were real, so both were built. No migration.

## The caps: 2,000 rows, 512,000 bytes (`src/lib/bills/import.ts`)

- **Rows.** `importBills` writes row by row inside ONE server action (about three round trips per row). The cap is what bounds that action's write time, not the file's size. 2,000 holds the ~1,133-bill backfill with ~75% spare and stays a few minutes of work. Not "double it" (1,000 would refuse the backfill) and not unlimited: 5,000 rows is a server action nobody should wait on, and a bigger file is split.
- **Bytes.** 1,000,000 never bound anything while rows were capped at 500. A real row is 100-200 bytes, so 2,000 rows is about 400 KB at the most; 512,000 sits under the 1 MB a Server Action body is allowed and still catches a file that is not a bills sheet.
- Proof: a 1,133-row CSV through the real preview on a dev server was accepted (566 rows ready, 567 rejected because the example's photo name is not in the inbox; no `tooManyRows`); the unit test pins 1,133 in, 5,000 out, 512,001 bytes out.

## The loader: `scripts/load-bills-inbox.mjs`

`node scripts/load-bills-inbox.mjs --folder <drive folder id> --as <email> [--recursive] [--env production] [--apply]`. Shape follows `upload-blood-work.mjs` (same Drive OAuth, same Management API, same environment guards), because brief and CLAUDE.md say to follow the existing machinery.

- **Dry run by default**, and the dry run does the real writes inside `begin ... rollback`. `--apply` commits.
- **Attached in place.** One `bills_inbox` card and one `attachments` row (`owner_type = bill_inbox`) per file, `drive_file_id` = the file's own id. Nothing is copied, moved or renamed on Drive, so the source folder is untouched and a second run is a no-op (a file already attached anywhere is skipped).
- **`file_name` is the file's name exactly**, since that is what the importer's join compares.
- **Same-named files are attached but listed under `duplicateNames`**: the importer rejects a name matching two photos (`photoMany`), so they could never join by name.
- Not done by it, on purpose: no copying into the app's `Bills/<year>/<month>` folder. Moving the originals is a decision about Lutan's Drive, not about the import.
- Proved against dev with a rollback harness on the same SQL (two fake files: two cards, two attachments, nothing left behind). **Not run against a real Drive folder**: no folder id for the image Drive exists yet (`#bldat` task 4).

## What the file names must look like for the join to be mechanical (finding for the planner to file; feeds `#bldat` task 4)

The join is an exact string match between the spreadsheet's `photo_filename` and the Drive file's name, extension included, case-sensitive, and it needs the name to be **unique across the whole folder tree loaded**. So: (1) the spreadsheet must carry one `photo_filename` per bill, copied from the Drive file name, not retyped; (2) names must be unique across every sub-folder (cameras restart at `IMG_0001`, so the same name in two month folders breaks the join, and the loader's `duplicateNames` is the check); (3) no Drive "(1)" copies or renamed files between the sheet being written and the load; (4) one file per bill row (a second page is a second inbox card, not joinable by this column). If the images have no stable names, the date-and-amount join (`#blimp` task 2, not built) is the only route.
