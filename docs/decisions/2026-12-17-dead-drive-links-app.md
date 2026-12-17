# Dead Drive links: the app half (#dlnkc t2, t4)

Built to `2026-12-17-dead-drive-links.md`. What it did not settle:

- **Where in the cron.** Last, after the alternating calendar sweep and translations, so it never takes their budget. It
  needs at least 6 subrequests to start; the route then reads the ids and stands aside if one request per hundred ids,
  plus the token and the write, will not fit. A shelter too big for what is ever left would stay due and hold up the
  others; the page's "last checked" date shows it.
- **It is a watched scheduled job** (`EXPECTED_WORKER_WRITERS`, daily), so a failure shows on System status.
- **Not moved.** The route imports `scripts/lib/drive-id-check.mjs` where it is, as other app code imports `scripts/lib`.
- **t4: a Clear stays cleared.** Only two things write `drive_file_sizes`: `recordFileSize`
  (`src/lib/storage/file-sizes.ts`), called after Drive has just accepted a file (`src/lib/google/drive.ts`
  `recordSize`, and the three video/reel finish routes); and `scripts/backfill-file-sizes.mjs`, run by hand, which lists
  only files Drive returns with `trashed = false`. Neither can write an id that 404s. A dead app link is reported apart
  from the ledger on the page; `check-drive-ids.mjs` is unchanged.
