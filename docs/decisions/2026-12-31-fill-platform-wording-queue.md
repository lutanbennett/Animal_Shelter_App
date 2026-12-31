# The platform wording queue fills itself at each deploy (#y1dqu t5)

**Date:** 2026-12-31 · **Stream:** `claude/y1dqu-queue` · No migration. Spec: `2026-12-30-platform-cards-and-wording-queue.md`.

## Where it runs

`scripts/deploy.mjs` calls `fillPlatformWording` after the upload, for the database that was deployed to (test fills dev, uat fills
UAT, production fills production). Nothing new to remember. It never fails a deploy: a failure prints the command to run by hand,
`node scripts/fill-platform-wording.mjs --env <name>`. `--plan` does not reach it. The console that reads the queue (t6) is on
production, so the queue that matters is filled by Lutan's own production deploy.

## What "waiting" means

- **App:** the Thai no person has read, worked out exactly as `list-thai-added.mjs` does it, from the ranges under "NEXT RUN" in
  `docs/thai-read-progress.md` (the console labels accepted unread on 2026-11-26 count as read). The ranges are constants in
  `scripts/lib/platform-wording.mjs`; reads made in the queue need no new range, because the row holds its own status.
- **Website:** `platform_content` lines whose Thai in the shelters' translation queue is not `approved`. Approved ones are left
  alone so nobody is asked twice. t7 moves that approval into this queue.

## Choices

- **Order is `created_at`** (no column, no migration): new rows are stamped in reading order, website lines first, then public
  dictionary areas, then staff areas, admin screens last. t6 must order by `created_at`.
- **Console wording** is `admin.productAdmin.*` except the public product site parts (about, cooper, spending, demo, enquiry, faq,
  the platform's name). A public part whose English is already a website line is not queued twice. `admin.status` stays in: shelter
  staff see it too.
- **A correction is safe on a re-run** (compared with `proposed`), and a correction later written into the dictionaries (t8) does
  not reopen the row.
- **Waiting app rows whose dictionary key is gone are deleted.** Reviewed rows are kept.
- **Lao** joins when #mulng t13 is done (`LANGUAGE` in the same file).

## Measured on dev, 2026-12-31

First run: 33 website and 2650 app lines, 2683 added. Second run: 0 added, 0 updated, 0 removed. Production is filled at the next
release; its counts will differ on the website side.
