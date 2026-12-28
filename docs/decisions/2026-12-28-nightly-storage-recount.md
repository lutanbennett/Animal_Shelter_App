# 2026-12-28 — The nightly storage recount (#stpie t1)

**Asked** (Lutan, 2026-12-27): true the storage figure up from the Drive, because scripts load files in bulk; nightly, not weekly.

**Built:** `POST /api/storage/recount` (`src/lib/storage/recount.ts`), bearer-keyed, called by the Worker cron while it is
01:00–04:59 in a shelter's own zone. One shelter a call, when its last count is over 20 hours old. It adds, resizes and
removes rows of `drive_file_sizes` to match the folder and sets `shelters.storage_counted_at`. It writes nothing else.

- **One flat listing, not a walk.** `backfill-file-sizes.mjs` asks once per folder: 124 calls for dev Lanna's 124 folders, far
  beyond the 50 subrequests a cron run has. The recount lists everything the account can see, 1,000 a request, and works out
  what is under the shelter's folder in memory.
- **All or nothing.** A failed or incomplete page, an exhausted budget, or a folder that does not appear in the listing
  changes nothing: a part listing would delete real rows. A file uploaded while the listing runs is left alone.
- **Every connected shelter**, its own Google or the platform's; never-connected and archived shelters are skipped.
- **Where it sits in the tick:** before the trial, calendar and translation stages, so their cost cannot starve it (the dead
  link check, last in line, never ran on production for that reason). On the tick it runs they stand aside and go next.
- **Several shelters due** are taken in rotation by tick, so one that always fails cannot hold the rest back.
- **Limit:** a listing over about 40,000 items would not fit the budget. It would fail visibly (System status, the date
  stops moving), not half-count.

**Proved on dev:** Lanna 241 files, 686,712,413 bytes before and after (nothing had drifted), count date 2026-12-07 to
2026-12-28; the folder-by-folder walk independently gives 241 files, 0.640 GB. `test-shelter-2` could not be counted locally
(`DRIVE_CREDENTIALS_KEY` is not set on this machine) and was left unchanged.

**Proof on production, after the next release and one night** (reads only):

```
node scripts/measure-storage.mjs --env production
node scripts/list-shelters.mjs --env production
```

Lanna's "sized files" and the console's figure should equal what `measure-storage` finds in its folder, with `counted` showing
that night. Repeat the morning after a bulk load. t1 stays open until both are read.
