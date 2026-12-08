# Who made the second backup folder, and why `backup.mjs` no longer makes one

**2026-12-08, `#bkwho`.**

## The writer: the Drive move to the platform account

`scripts/drive-move-to-platform-account.mjs --apply` (see `2026-12-06-drive-move-to-platform-account.md`). It walks the
shelter's whole old tree and copies every file. That tree still had an `Admin/Backups` folder holding 16 dumps from
before the backups got their own folder, so they were uploaded afresh into the backup account.

Evidence, read from the run's own id map (kept outside the repo, in the main checkout's `.local/`):

- it lists a folder `Production/Admin/Backups` and 16 files, named `2026-11-05T1317Z` to `2026-11-18T2000Z`, newest first;
- the id it recorded for the folder it made **is the id of the folder `#bktok` trashed**.

So it was not `backup.mjs` (which only names a file for the moment it runs, so cannot produce old names), not the Pi, and
not a person copying by hand. The earlier reads ruled out other things correctly; none looked at the move scripts.
Drive's activity feed was not needed and was not tried.

## What the other forensic reads showed

- The main checkout's `.env.local` and `.env.deploy.production` set `BACKUP_DRIVE_FOLDER_ID`. The other worktrees'
  `.env.local` do not, and hold no backup token: `worktree.mjs` copies only an allow-list of keys.
- A worktree has no `.env.deploy.production`, so by `loadEnv()` `--env production` stops there. Read from the code, not
  run: a trial run was refused by the session's permission mode.

## What `backup.mjs` did, and does now

Before: with `BACKUP_DRIVE_FOLDER_ID` unset it looked for `Backups` under `GOOGLE_DRIVE_ROOT_FOLDER_ID` and, finding
none, made one, logging only "Created the Backups folder in Drive."

Now: it refuses, uploads nothing and says which setting to fill in. `--create-new-backups-folder` is the one way to make
it, and warns with the new folder and its parent. A `--local-copy` dump is still kept on a refused run. Same line as
`2026-12-07-backup-path-guard.md`, on the Drive side: where the database is written is guarded.

**Every environment, not just production.** The only run that needs to make a folder is an environment's first ever
backup, which one flag covers. The scheduled production job names its folder directly, so it is unaffected. One rule is
easier to trust than one that depends on which environment the script thinks it is in.

## The check

`check-backup-reach.mjs` now also lists every dump of the environment that the backup token can see **outside** the
configured folder, and fails for production. That is what would have caught this: the guard above would not have, since
`backup.mjs` was not the writer. `check-backup-folder.mjs` pins that `backup.mjs` makes no folder itself.

## Left for the planner

- Run `node scripts/check-backup-reach.mjs --env production` from the main checkout; the new part has not run against Drive.
- Both move scripts still copy any dump found in a source tree. Skipping `*.dump.age`, or saying so in the dry run, is open.
- `#bktok` says 5-18 November exists only in the bin. The move only reads its source, and an earlier run copied the same
  tree to another account, so copies are likely in both. Not checked. They are encrypted.
