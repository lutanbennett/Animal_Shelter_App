# The nightly backup writes its own status file, and the tile reads it

**2026-12-01, stream `backup-tile-truth`, backlog `#bkloc`.** A reporting fault, not a backup fault:
the Pi's 03:00 backup ran every night (13 kept in Drive, newest `lannacare-production-2026-11-30T2000Z.dump.age`,
03:01 Bangkok on 2026-12-01, read from `~/backups/backup.log` on the Pi), while System status said none
had been found.

## Why the tile was wrong

`scripts/lib/backup-folder.mjs` decides where backups live from whichever setting it is given. The Pi's
job is given `BACKUP_DRIVE_FOLDER_ID` (its log says so in words); an app given only
`GOOGLE_DRIVE_ROOT_FOLDER_ID` looks for a folder *named* `Backups` under the photo root, which is a
different place. Which setting production's app holds is a Worker secret and was not read.

## Why fix (2), not (1)

(1) was to give the app the same folder setting as the Pi: one setting, but the same trap for the next
environment and for anyone who moves the folder. (2) follows `#pimir`: the job writes what it did to a
small file and the tile reads it, so no second copy of a folder id has to be kept in step, and the tile
works even when the app cannot reach Drive.

- **Writer:** `scripts/lib/backup-status.mjs`, called by `scripts/backup.mjs` after the upload is
  confirmed (`ok`) and from `fail()` or any uncaught error (`failed`). Shape `{lastAttempt, lastSuccess,
  result, detail}` as the mirror and clone, plus `env`, `newest`, `newestAt`, `count`. A failed run keeps
  the last success, so age turns it red. Writing never fails a good backup.
- **Where:** beside the `--local-copy` folder, so `~/backups/status.json` on the Pi (or `--status-file`).
  Chosen so **the crontab needs no edit**. The production app on the Pi runs as `lutan` with
  `HOME=/home/lutan` (read from the running service, 2026-12-01), and reads `$HOME/backups/status.json`
  (`BACKUP_STATUS` overrides).
- **Reader:** `BACKUP_SPEC` in `src/lib/status/pi-jobs.ts`, read through `readPiJob`, mapped into the
  tile's existing facts by `backupOutcome()` in `health.ts`. The tile component is unchanged.

## What the tile says

| File | State | Why |
|---|---|---|
| Fresh (under 30 h) and `ok` | green, newest dump, its age, count kept | |
| Over 30 h old, or last night `failed` | amber | one night missed; the dumps already in Drive are untouched |
| Over 50 h old, or never succeeded | red | two nights missed is a real fault and must look like one |
| **Absent** | Drive look as a second source; if it finds nothing, **amber "has not reported yet"**, never "no backups" | absent only means the job has not run with this release; reading it as "none" is the fault being fixed |
| Not valid JSON | amber | as the other two jobs |

Same 30/50-hour pair as the mirror (also daily). The old Drive thresholds were 2/3 days.

## How the writer reaches the Pi (deliverable 7)

**No separate install.** The cron (`0 3 * * * cd $HOME/Animal_Shelter_App && node scripts/backup.mjs
--env production --keep-days 14 --local-copy $HOME/backups/lannacare`) runs the production checkout, so
the writer arrives with the next **production Pi release** (Lutan's) and writes its first file at the
03:00 after it. No sudo, no crontab change. The writer was run once on the Pi's own Node (v22) in `/tmp`
and removed; nothing on the Pi was changed.

## The old "root" fallback (deliverable 8)

**Kept, as the second source.** Off the Pi (the Worker's alert run) the tile still looks in Drive, and on
the Pi it is used until the first status file exists. Removing it would need the Pi's health feed to
carry the backup (as `askPiAboutJob` does for the mirror), which is more than a few lines: left for a
follow-up. Until then the Worker's alert mail can still report "no backups" if production's Worker holds
only the photo root; giving it `BACKUP_DRIVE_FOLDER_ID`, or carrying the backup in the Pi's feed, closes it.
