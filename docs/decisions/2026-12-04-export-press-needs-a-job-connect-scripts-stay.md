# One shelter's export as a console press needs a background job; the connect scripts stay (#noscr)

**Stream `shelter-export-press`, 2026-12-04.** Nothing here was put to Lutan.

## 1. The export cannot be a press in the Worker (deliverables 1, 4)

`scripts/shelter-export.mjs` reads every table through the **Supabase Management API** with `SUPABASE_ACCESS_TOKEN`, pages 500 rows at a
time, builds the whole SQL file in memory and encrypts it to `BACKUP_AGE_RECIPIENT` with age. Checked: neither name appears in `src/`,
`worker/` or `wrangler.jsonc`. The Worker holds neither the token (a developer-level secret, not a database one) nor the recipient key,
and a whole shelter is many requests and a file built in memory, not a sub-second call. Honest answer: **it needs a background job**
(a press that records a request, and a Pi or other worker that runs the script's logic and delivers the encrypted file, as
`scripts/pi/drive-export.mjs` and `drive-mirror.mjs` already do for Drive). That is a different stream and was not built here.

Also unsettled and for the planner: *who receives the file*. The script encrypts to a developer's key, so a padmin could not open it. A job
would need to deliver somewhere (the shelter's Drive, or the existing `--readable` zip) and say which key it is encrypted to.

## 2. Console or shelter-side (deliverable 2)

Build the console press first, as the brief says, once the job exists. A shelter-side press (`/admin/...`, card-governed) should be its
own item, asking a new activity such as `shelter.export`, delivering the `--readable` copy only. Not built.

## 3. The two connect scripts are a documented fallback, not superseded (deliverable 5)

The console text (`connectionsNote`, `src/lib/i18n/dictionaries/en.ts`) says only the shelter's Admin can connect, and Settings has the
screen. But `docs/shelter-onboarding-runbook.md` (Steps for Drive and Calendar) still names both scripts as *"Fallback: the terminal"*, and
`#drvcl` records the Settings press on production as still outstanding (the Director's). The scripts also have the one case the screen
cannot do: connecting with the shelter's own OAuth client and a minted refresh token. **Left in place.** Retire them in the change that
closes `#drvcl` and removes the runbook fallback.

Neither connect script takes anything a console press would add: both need secrets the console cannot hold.
