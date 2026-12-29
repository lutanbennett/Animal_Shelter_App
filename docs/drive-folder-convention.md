# The shelter's Google Drive tree

Written 2026-12-08 (`#drtre`). The fixed names live in `src/lib/google/drive-folders.ts`;
`node scripts/check-drive-folder-names.mjs --list` prints each one and every line that uses it.
**Nothing in production's Drive has been renamed or moved yet.**

## Shape: the agreed tree

**Agreed with Lutan, 2026-12-10, walking the live tree together. It is his, not a proposal.** Re-written the same
week the code was changed to match (`#drtre`). The top level is five folders plus one:

```
Residents/<Name> (<code>)/
  Photos/<category>/<year>           the day is in the file name
  Medical/<year>/<MMDD>              blood tests and procedures together, by the day they happened
  Adoption updates/<yyyymmdd>
Projects/<category>/…                the seeded categories keep their names (below); a dated project is `YYYY-MM name`
  Events/<year>/<date title>         an event is a project: a start and a finish
  Community Outreach/<yyyy-mm>       outreach visits
Finances/
  Bills/<year>/<yyyy-mm>             by the bill's own date (#bldat); a year-only bill is in <year>; unreadable is Undated
  Donations/<year>                   receipts; the Receipts level is gone
  Foundation papers                  asked for by the accountant
Admin/                               Bulk Uploads, Icons and app images, PDF Templates, Labels (medication labels)
Website/                             the site's own images, plus Memes, Reels, Merch, Updates/<yyyy-mm>
Temp/                                Uploads/<yyyy-mm> and Unsorted/: they empty themselves, do not curate them
```

**Parts of the earlier version of this section that were WRONG, so nobody trusts what they read from it:**

- It believed `Projects` was empty shells. It is the largest area (989 MB of 1,205 MB at the 2026-12-10 reading).
- It was written from the wrong root: `.env.deploy.production` still named the move's SOURCE folder, not the live one.
  Every count in it came from there. The live root is `Production (lanna)`.
- It said "by subject, top level" and put Bills, Events, Outreach visits, Foundation papers, Medications, Memes, Reels, Merch,
  Uploads, Unsorted and Website updates each at the top, which would have taken the top level from 9 to 17. They now sit
  under the five above.
- It kept `Admin/Donations/Receipts` and said `Admin` was for people to browse. Donations are finance, not admin.
- It listed `Home screen icons` and `Product site` as the shelter's. They belong to the platform's own folder.

**The seeded project categories keep their names permanently** (the Director defined them, Lutan 2026-12-10): `Shelter Projects`,
`Community Projects`, `Community Outreach`, `Visitors and Volunteers`, `Social Media`, `Puppies`, `Sterilisations`, `Donations`,
`Fundraising Campaigns`, `Events`, `Rescues`, `Miscellaneous` (0034). The naming rules below do not apply to them.

**Built 2026-12-17:** the resident branches above, no status level for maintenance jobs, and file names on upload (below).
**Existing files:** `scripts/drive-move-existing.mjs` moves the old folders into this tree and renames what has a database record
(dry run by default). It has been run on dev; production is owed (#drtre t11, t13).

## File names

Every file the app stores is named `YYMMDD - <type> - <original name>` (`src/lib/google/drive-names.ts`, the one rule; a script
can import it). A bill known only to the month is `YYMM`, to the year `YY`, and an unreadable date is `Undated`. A file waiting in
`Temp/Uploads`, in the medical email queue or in Foundation papers keeps its own name until it is filed. Not named this way: website images, Merch,
Shelter Friends, medication labels, memes, Foundation papers and the platform's own files.

An older photo or blood test is still in its `YYMM` or `Blood Tests/` folder. The deceased archive tells the two apart by the name, so
the pass over existing files must **rename and move together**.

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

- **For people to browse:** `Residents` (including `Deceased`), `Projects`, `Finances`, `Admin`.
- **The app's working space, not to be tidied by hand:** `Temp` (`Uploads`, `Unsorted`), `Website` (`Updates`, `Memes`, `Reels`, `Merch`).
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
| `Admin` | by name (`Labels` only) | `management/medications/actions.ts` | **No** |
| `Finances` | by name | `drive.ts` `ensureBillsFolder`, `donations/receipts-server.ts`, `management/foundation-papers/actions.ts` | **No** |
| `Temp` | by name | `drive.ts` `ensureUploadsFolder`, `api/photos/pending/route.ts` | **No** |
| `Website` family: `Updates`, `Memes`, `Reels`, `Merch` | by name, below `Website` | `drive.ts`, `memes/actions.ts`, `api/reels/start/route.ts`, `api/merch/photos/route.ts` | **No** |
| `Projects/Events`, `Projects/Community Outreach` | by name, below `Projects` | `drive.ts` `ensureEventFolder`, `api/outreach/[id]/photos/route.ts` | **No** |
| `Uploads` | by name | `drive.ts` `ensureUploadsFolder` | **No** |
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
| `Shelter Projects`, `Enclosure Maintenance`, zone, enclosure | by name, every sync | **No** |
| `Deceased`, `Photos`, `Medical`, `Blood Tests`, `Procedures`, `Adoption updates`, category and date folders | by name | **No** |
| `Donations`, `Shelter Friends`, `No place given`, `Zone-wide` | by name | **No** |
| `Admin/Bulk Uploads`, `Icons and app images`, `PDF Templates` | never looked up | **Yes** |

**So a rename is always two changes together:** the value in `drive-folders.ts` deployed, and the Drive folder
renamed, with nothing uploading in between.
