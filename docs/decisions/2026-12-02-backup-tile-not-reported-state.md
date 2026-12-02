# The Daily backup tile: a neutral "not reported yet" state, and no Drive look on the Pi (#bkloc)

**Fix chosen: the "better" one, and it was already half built.** #1975 made the job write its own
`status.json` so the app needs no folder setting at all and the uploader and the checker cannot be given
different settings. Giving the app `BACKUP_DRIVE_FOLDER_ID` (the quick fix) would not have worked anyway:
the app signs in to Drive as the shelter's account, the backups sit in the backup account's folder, so the
Drive look cannot find them whatever id it is given (read from the item, 2026-12-02). This change finishes
the pattern: **on the Pi the Drive look is retired**; off the Pi (dev, the Worker) the shared rule in
`scripts/lib/backup-folder.mjs` is unchanged.

## The three "nothing to show" states (`src/lib/status/backup-tile.ts`, pinned by `backup-tile.test.mjs`)

| Shown | When |
|---|---|
| **Can't tell yet** (new, neutral, English and Thai) | on the Pi, no `status.json` exists yet, so nothing is known |
| **Couldn't find a recent backup** (red, unchanged) | the job's file or a Drive look was read and held no backup |
| the error text "was not told where backups are kept" | neither folder setting is present (off the Pi); the tile carries the error and no facts |

The two older messages ("was not told…" and "looked in …") are kept distinct, as they are how a person
tells the two causes apart. The "not reported yet" detail no longer says "each night".

## Inherited evidence (measured on the production Pi 2026-12-02, not by this stream)

Newest dump written 2 Dec 03:01, 14 kept, 15 local copies, log clean. `~/backups/status.json` does not
exist because the Pi still runs the old job.

## Hand-over

The prerequisite is the **production Pi release** (Lutan's), not a night. After it the job can be run once
by hand (`node scripts/backup.mjs --env production --keep-days 14 --local-copy $HOME/backups/lannacare`
from the production checkout) and the tile reads it at once.

## Not done here

The Worker's alert run still judges the backup by the Drive look; filed by the planner, not fixed here.
No release note: the fix reaches production only with his Pi release (`2026-10-11-release-note-truth-rule.md`).
