# The loading scripts keep the storage ledger (#stkjb t5, 2026-12-31)

- **A script twin, not the app's `file-sizes.ts`.** That module takes the shelter and the service client from a web
  request. `scripts/lib/storage-ledger.mjs` applies the same rules, writes through the Management API as the loaders
  already do, and names the shelter in the statement, so no row can land with a null shelter.
- **It sits inside `driveOn()`.** `shelterDriveAccount()` hands out the ledger with the account, so a loader needs no
  code of its own. An account with no ledger can read but `upload()` and `trash()` refuse before calling Drive.
- **The move scripts record at `--go-live`, not `--apply`.** Go-live remaps every `*drive_file_id` column, which includes
  `drive_file_sizes`. A row added for a new id during `--apply` would count the file twice and then collide with the
  remap on the primary key, failing the whole transaction. So the go-live statement upserts the copies after the remap.
- **The check is a test** (`scripts/script-drive-ledger.test.mjs`, run by `npm test`). It reads source text, so a Drive
  call written in a new shape could pass it. Its exempt list says why for each entry.
- **Found, not fixed: the app's folder trash.** `trashFile()` on a folder (`src/app/maintenance/actions.ts`,
  `src/lib/projects/drive-sync.ts`) forgets only the folder's id, not the files inside. It is app code, not the scripts'
  path. The nightly recount removes those rows for connected shelters.
