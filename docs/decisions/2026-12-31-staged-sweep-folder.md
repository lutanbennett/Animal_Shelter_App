# The staged-upload sweep reads the folder uploads are written to (#stgor t3, #rcdrv t1)

**The fault.** Uploads moved to `Temp/Uploads` on 2026-12-11 (`UPLOADS_PATH`); the sweep and `report-staged-orphans.mjs` still asked for `Uploads` at the top of the Drive.

**One lookup.** Both now call `findStagedFolder` (`scripts/lib/staged-orphans.mjs`), which walks `UPLOADS_PATH` and never creates a folder. `scripts/staged-orphans.test.mjs` fails if the writers or the readers stop using it.

**Where a missing folder shows.** The existing "Scheduled jobs" tile on System status (and its existing alert mail). The route answers 424 with a `fault`, the Worker puts those words in the run's line. No new surface. It is a fault only if some `document_uploads` row exists; a shelter that has never staged a file has no folder, which is normal and stays a note. Limit: the row check is across shelters, while the cron reads only the environment's Drive.

**Recount.** It loops over shelters with no request, so `driveRootFolderId()` cannot serve it. `driveRootFolderIdOf(row)` in `src/lib/shelter-settings.ts` applies the same rule to a row in hand, which keeps the environment variable read in one file and needs no registry record.

**Measured on dev, 2026-12-31** (`report-staged-orphans.mjs --shelter lanna --env test`): 17 files in 1 month folder, 4 with a row, 13 under 30 days, 0 orphans. With `--days 1`: 12 would be orphans. The route on `next dev`, report mode: `{"mode":"report","scanned":17,"referenced":4,"young":13,"orphans":[],"removed":0}`, 200. Removal stays off.
