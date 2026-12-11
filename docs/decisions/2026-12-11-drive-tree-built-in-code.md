# The agreed Drive tree, built in code (`#drtre`)

**What changed.** `src/lib/google/drive-folders.ts` now names paths, not single folders: `Finances/Bills`, `Finances/Donations/<year>`,
`Finances/Foundation papers`, `Admin/Labels`, `Website/{Updates,Memes,Reels,Merch}`, `Projects/Events`, `Projects/Community Outreach`,
`Temp/{Uploads,Unsorted}`. Callers walk them with the new `findOrCreateFolderPath` in `drive.ts`. `scripts/bills-refile-by-bill-date.mjs` now
files into `Finances/Bills`.

**NOT done, on purpose.** The resident branches (photos by year, `Medical/<year>/<MMDD>`) and the maintenance status level: the brief says the
residents tree is out of scope, and they are decided-but-separate changes. The Drive move of folders that already exist.

**A deploy of this code writes to the new paths at once.** Until someone moves the existing `Bills`, `Admin/Donations/Receipts`, `Medications/Labels`
and `Memes` folders, new files land in new folders beside the old ones (nothing breaks, nothing is lost). Production deploy stays Lutan's.

**X-ray, fixed at source.** The type is data: `procedure_types.name`. The inline "new type" form matched only the exact name (`ilike`), so "Xray" and
"X ray" made second types. It now matches on `procedureTypeKey()` (letters and digits, lower case). Duplicates already in production are merged at
`/admin/procedure-types` (0047's merge); not done from a worktree.

**Task 4.** #2269 (tasks 1-2) files new bills by the bill's own date; #2289 adds the re-file script. Between them the `#drtre` task "File bills by the bill's
own date" is closed. The script finds 0 files on production today, so it does nothing until the import lands.

**Left alone:** pointing `.env.deploy.production` at the live root, and removing the platform files from the shelter's tree: both need production.
