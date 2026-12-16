# Moving the old Drive folders and renaming the files already there (`#drtre` t11, t13)

`scripts/drive-move-existing.mjs` (rules in `scripts/lib/drive-move-existing.mjs`). Dry run by default; `--apply --confirm <count>`.
Run on dev; production is the planner's, after `remove-platform-copies.mjs` and `fix-buddhist-dates.mjs`, and Lutan sees the dry run first.

## Old folder to new

| Old | New |
| --- | --- |
| `Bills` | `Finances/Bills` |
| `Foundation papers` | `Finances/Foundation papers` |
| `Admin/Donations/Receipts` | `Finances/Donations` |
| `Events` | `Projects/Events` |
| `Outreach visits` | `Projects/Community Outreach` |
| `Website updates` | `Website/Updates` |
| `Memes`, `Reels`, `Merch` | `Website/…` |
| `Uploads`, `Unsorted` | `Temp/…` |
| `Medications/Labels` | `Admin/Labels` |
| `…/Enclosure Maintenance/<Zone>/<Enclosure>/<Status>/<job>` | the status level goes |
| resident `Photos/<category>/<YYMM>` | `Photos/<category>/<year>` |
| resident `Blood Tests/…`, `Procedures/…` | `Medical/<year>/<MMDD>` |

`Medical inbox` is not in the agreed tree and is still the folder the code writes, so it is left.

## Choices

- Moves and renames only, so every file keeps its id. The only thing binned is a folder that is empty when re-read.
- Where the app has already made the new folder, the old one is merged into it, folder by folder. A folder a database row
  points at is never binned; it is reported.
- A file is renamed and moved only when a database row gives its type and date. The rest are counted per area and left.
  A name that already starts with a date (`YYMMDD - `, `YYMM - `, `YY - `, `Undated - `) is never rebuilt.
- `attachments.purpose` is `bill` by default on every row, so it cannot say a file is a bill; the owner type does.
  The first dev dry run caught this.
- The database follows Drive (`file_name`, and a procedure's `sub_folder`), one row at a time, with the deceased lock lifted
  for that statement. A run that fails part way is finished by running it again.

## Found, not fixed

- A deceased resident's offline `index.html` links its files by relative path. It is rewritten only when their record is
  next saved; the dry run lists who is affected.
- `video_uploads.file_name` and `lab_report_reads.file_name` keep the old name: they record what was uploaded or read.
