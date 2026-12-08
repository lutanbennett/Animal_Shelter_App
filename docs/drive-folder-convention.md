# The shelter's Google Drive tree

Written 2026-12-08 (`#drtre`). The fixed names live in `src/lib/google/drive-folders.ts`;
`node scripts/check-drive-folder-names.mjs --list` prints each one and every line that uses it.
**Nothing in Drive has been renamed or moved.**

## Shape: by subject

The top level says what a file is about. Below it, the folder follows how people look for it:

- animals: `Residents/<Name> (<code>)/<kind>/<date>`
- dated paperwork and events: `<subject>/<year>/…` or `<subject>/<yyyy-mm>`
- work: `Projects/<category>/…`, mirroring the app's project folders

Not by year at the top: an animal's record would be split across years. Not by resident at the top:
most of the tree is not about one animal.

## Naming

- **Sentence case** ("Outreach visits", "Foundation papers"). Proper names keep their capitals.
- English, spaces between words, no underscores. A `/` in a name from data becomes `-`.
- Dates in new folders are `yyyy-mm-dd`, `yyyy-mm` or `yyyy`.
- A new fixed name goes in `drive-folders.ts`, never in the caller.

Names that do not follow this yet, to change only as part of the move:

| Now | Convention |
| --- | --- |
| `Blood Tests` | `Blood tests` |
| `Shelter Friends` | `Shelter friends` |
| `Shelter Projects`, `Enclosure Maintenance` | `Shelter projects`, `Enclosure maintenance` (the first is also a database category row) |
| resident date folders `YYMM`, `YYYYMMDD` | leave: thousands of files, no gain |

## What the shelter sees and what only the app writes

The shelter owns the account, so it sees everything. The difference is who is expected to change it.

- **For people to browse:** `Residents` (including `Deceased`), `Projects`, `Admin`, `Website/Shelter Friends`,
  `Bills`, `Foundation papers`, `Events`, `Outreach visits`.
- **The app's working space, not to be tidied by hand:** `Uploads`, `Website updates`, `Unsorted`, `Website`,
  `Medications`, `Memes`, `Reels`, `Merch`.
- **Made by people, never read by the app:** `Admin/Bulk Uploads`, `Admin/Icons and app images`,
  `Admin/PDF Templates`. No code names them.
- **Not the shelter's:** `Home screen icons` (`#icnlf`) and `Product site` (`#pdsit`). They belong in the
  platform's own folder and not in any shelter's tree. This convention gives them no place in it.

## Is it safe to rename? Per folder

"Safe" means a rename in Drive alone leaves the app working. Files are stored by id, so **no rename breaks
an existing link or photo**. The harm is that the next write makes a new, empty folder under the old name.

| Top-level folder | How the code finds it | Where | Safe to rename in Drive alone? |
| --- | --- | --- | --- |
| `Residents` | by name | `drive.ts` `ensureResidentFolder`, both deceased moves; `upload-blood-work.mjs` | **No.** New animals go to a second `Residents` |
| `Projects` | by name, every time | `drive.ts` `ensureProjectFolderPath`, `syncMaintenanceJobFolder` | **No** |
| `Website` | by name | `admin/website/actions.ts`, `shelter-friends/actions.ts`, `shop/upload.ts` | **No** |
| `Admin` | by name (receipts only) | `donations/receipts-server.ts` | **No** |
| `Bills` | by name | `drive.ts` `ensureBillsFolder` | **No** |
| `Medications` | by name | `management/medications/actions.ts` | **No** |
| `Memes` | by name | `memes/actions.ts` | **No** |
| `Events` | by name | `drive.ts` `ensureEventFolder` | **No** |
| `Uploads` | by name | `drive.ts` `ensureUploadsFolder` | **No** |
| `Website updates` | by name | `drive.ts` `ensureWebsiteUpdatesFolder` | **No** |
| `Merch` | by name | `api/merch/photos/route.ts` | **No** |
| `Reels` | by name | `api/reels/start/route.ts` | **No** |
| `Outreach visits` | by name | `api/outreach/[id]/photos/route.ts` | **No** |
| `Unsorted` | by name | `api/photos/pending/route.ts` | **No** |
| `Foundation papers` | by name | `management/foundation-papers/actions.ts` | **No** |
| `Backups` (if at the root) | by stored id when `BACKUP_DRIVE_FOLDER_ID` is set, otherwise by name | `scripts/lib/backup-folder.mjs` | Only where the id is set |
| `Product site` | by name, in the platform folder | `platform/content/actions.ts` | **No** |
| `Home screen icons` | by name, in the platform folder | `scripts/sync-home-icons.mjs` | **No** |

Below the top level:

| Folder | How found | Safe? |
| --- | --- | --- |
| A resident's own `<Name> (<code>)` | stored id (`residents.drive_folder_id`), then name | **Yes** once the id is stored; not before |
| A project folder or category | stored id (`project_folders.drive_folder_id`), then name | **Yes** once stored, but rename in the app, which renames Drive |
| A maintenance job folder | stored id; the app renames and moves it | The app owns it |
| `Shelter Projects`, `Enclosure Maintenance`, zone, enclosure, status | by name, every sync | **No** |
| `Deceased`, `Photos`, `Blood Tests`, `Procedures`, `Adoption updates`, category and date folders | by name | **No** |
| `Donations`, `Receipts`, `Labels`, `Shelter Friends`, `No place given`, `Zone-wide` | by name | **No** |
| `Admin/Bulk Uploads`, `Icons and app images`, `PDF Templates` | never looked up | **Yes** |

**So a rename is always two changes together:** the value in `drive-folders.ts` deployed, and the Drive folder
renamed, with nothing uploading in between.
