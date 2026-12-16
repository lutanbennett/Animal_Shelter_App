# Tidy the shelter's Drive before the files are moved (#drtre t8, t9)

Brought forward by Lutan, 2026-12-16. Both are scripts, dry run by default, run by the planner from the main checkout
because a worktree cannot write production.

## Platform copies (`scripts/remove-platform-copies.mjs`)

- Only the shelter tree's `Home screen icons` and `Product site` folders are considered.
- A file any database row points at (or under a folder a row points at) is never touched. The id columns are read from
  `information_schema`, so a new one is picked up.
- An icon goes when the platform folder holds the same path, or the live catalogue no longer draws it. One still in the
  catalogue but missing from the platform folder is kept until `sync-home-icons.mjs` has drawn it.
- An unreferenced product picture goes even when it is the only copy (`IMG_0020.jpeg`); the dry run says ONLY COPY.
  Everything goes to Drive's bin, so 30 days to take it back.
- The shelter side uses the account and root the app serves (the database), not the env file's (#dvtwo).
- Emptied folders are left.

## Buddhist-era dates (`scripts/fix-buddhist-dates.mjs`)

- Every typed date on the named residents' records with a year from 2400 to 2699 loses 543 years; an adoption update's
  `YYYYMMDD` folder name too. 29 February with no counterpart becomes the 28th and is flagged.
- `placement_history` dates are immutable and a deceased resident is locked: both are lifted inside the one transaction.
  Audit triggers stay on.
- The `6907`/`6811` Drive folders are left for the folder move (t12, t13), which dates folders from `date_taken`.
  Renaming them now could collide with a real `2607`.

## Found, not fixed: a Buddhist-era year can still be entered

`dmyToIso()` (`src/lib/date-input.ts`) accepts any four-digit year, and the photo upload route checks only the
`YYYY-MM-DD` shape. So `15/07/2569` typed into a date box is still stored as the year 2569, except where the box has a
`max` date.
