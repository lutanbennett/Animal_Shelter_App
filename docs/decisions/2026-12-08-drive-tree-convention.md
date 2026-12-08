# The Drive tree: a written convention, and folder names in one module (`#drtre`)

**Decided:** keep the by-subject shape; sentence case for fixed names; rename nothing until the account move
(`#rqv5c`) is done. The convention and the per-folder safety table are `docs/drive-folder-convention.md`.

**Where the names live:** a new `src/lib/google/drive-folders.ts`, not more constants in `drive.ts`. `drive.ts`
imports server-only code, so a script cannot import it; the new file has no imports. It replaced
`src/lib/home-icons/folder.ts` and the constant in `adoption-updates/options.ts`.

**Safety table:** every top-level folder the app writes is found by name. Only folders with a stored id
(a resident's own, a project folder, a maintenance job) and the hand-made ones under `Admin` can be renamed in
Drive alone.

**Enforceable by a check?** Partly, and it is written: `scripts/check-drive-folder-names.mjs`, part of `npm run
lint`. It refuses a quoted name passed to a folder helper, or a quoted `*_FOLDER` / `*_PATH` constant, outside
the module. It cannot see a name inside a query string (`scripts/lib/backup-folder.mjs`, `Backups`), the
platform-folder list in `scripts/lib/drive-move-guards.mjs`, or a name in a differently named variable.
Matching every string equal to a folder name was rejected: "Residents" and "Photos" are also screen labels.
Two upload routes held `FOLDER = "Medical"` / `"Shelter"`; those are photo categories stored in the database,
so they were renamed `CATEGORY`.

**"Projects has 18 folders and no files" is not so.** The same 2026-12-05 move map shows 163 files under
`Projects`, all in subfolders. The empty folders include status folders such as `…/Zone-wide/In Progress`: a
status change moves the job folder (`syncMaintenanceJobFolder`) and nothing removes the folder it left. That
cause is read from the code, not observed. Project folders themselves are only created on a first upload.

**Not established:** the tree holds `Shelter projects` while the code says `Shelter Projects`, and only one
exists. Whether Drive's name match ignores case has not been tested. Test it before any case-only rename.
