# backfill-file-sizes names its environment, and the production figure was already counted (#stgpr)

## What changed

`scripts/backfill-file-sizes.mjs` read bare `process.env`, so whichever env file it was handed (`node --env-file=...`) decided,
silently, which database it upserted `drive_file_sizes` into and stamped `shelters.storage_counted_at` on. It now:

- **requires `--env test|uat|production`**, with no default (a script that writes does not guess; `parseEnvArg` alone would
  have defaulted to `test`);
- loads that environment's values itself (`scripts/lib/env.mjs`) and runs `checkEnvironment` (`scripts/lib/drive-move-guards.mjs`,
  the guard `measure-storage.mjs` and the drive-move scripts already use) **before any read or write**;
- prints `Environment: <env>, project <ref>` and whether it is counting or writing, first;
- refuses any unknown argument (`--aply` no longer silently counts).

**Seen refusing** (the `--env test` flag with production's project URL forced in through the shell, which beats the env files):

    FAIL: Refusing: --env test reached project dbkodyyxxhtygxcxmfcu, which src/lib/app-env.ts says is "production", not "dev".
    The env file is wrong; nothing was read or written.

`list-shelters.mjs` gained `platform storage` (`uses_platform_storage`), `counted` (`storage_counted_at`) and `sized files`
(rows in `drive_file_sizes`), read-only as before.

## The figure is not wrong in the way the item said (read 2026-12-09 ~15:20Z, production `dbkodyyxxhtygxcxmfcu`, all read-only)

`list-shelters.mjs --env production`: `lanna` platform storage **yes**, counted **2026-12-07 09:50Z**, **1020** sized files;
`trial-1` no, never, 0. Only the backfill writes `storage_counted_at`, so **the production backfill had already been run on
2026-12-07**; the item's step 2 was done before it was written up as outstanding. The flag was ticked (0497, as the item's own tail says).

`measure-storage.mjs --env production` (walks the live Drive tree): **1004 files, 1134.6 MiB**. The ledger
(`select count(*), sum(size_bytes) from drive_file_sizes`, read-only Management API): **1020 files, 1,218,603,794 bytes = 1162.2 MiB**.

So the tile reads **16 files / about 27.6 MiB (2.4%) high**. Not a stale count, not another shelter counted in, not a missing
flag: the already-documented drift of `2026-12-09-storage-figure-drift-is-said.md` (#stdrf; a file removed by hand in Drive stays
in the ledger). Which 16 files was not established. The tile already says it can read high.

## The plan for whoever runs a backfill (not needed for production now; kept for UAT or a new shelter)

    node scripts/backfill-file-sizes.mjs --env <env>            counts every shelter ticked uses_platform_storage; writes nothing
    node scripts/backfill-file-sizes.mjs --env <env> --apply    upserts one row per file with a size (existing rows untouched), then stamps storage_counted_at

Production needs `.env.deploy.production` in the folder it is run from (it exists only in the main checkout, not in worktrees) and
the Google values (`BACKUP_GOOGLE_OAUTH_*`, or `GOOGLE_OAUTH_*` for a shelter with no connection of its own) falling through from
`.env.local`. Expect one line per shelter (`<key>: N folders, N files, X GB, N Drive calls`) and, with `--apply`, `Added N; M already had a size.`
It works if `list-shelters.mjs --env <env>` then shows the shelter's `counted` date and `sized files`. If it stops half way (Drive error),
nothing is stamped as counted and rows already upserted stay; running it again is safe because existing rows are never rewritten.
Re-running it on production now would add the files uploaded outside the app's recording, not remove the 16 stale ones.

## Release note

None in this PR. Re-running was never needed, so the note is not blocked by a run, but whether to announce the gauge belongs with
the release that carries it; left as the item's open task.
