# A leaving shelter's data: plain files and a download link

Lutan, 2026-12-06: *"I want an unencrypted file given to the shelter when they press the leave the system button."* *"I don't
want to have to have a human decrypting things."* Then: *"it needs to be easy for a product admin - no decrypting just send the
file. Or a download link that gets sent to the shelter. That is fine too."*

**Supersedes in part** `2026-12-06-shelter-export-key.md`: that kept the export encrypted and re-wrapped it by hand, which was
rejected. Still true from it: no shelter-held key. Platform backups stay encrypted; only this export is plain.

## What was built
- The console press (product administrator, second step; no shelter-side button, no card) files a plain request (0495).
- The Pi job runs the export with `--plain-for-request <id>`, which refuses unless that claimed request exists for that shelter.
- Files go to the private bucket `shelter-exports`, which has no storage policy; the drive copy is deleted at once.
- Console: download each file, or make a link. Only the link's hash is stored. Opening the link takes nothing (mail scanners
  follow links); each file's button takes it once. Downloads are 60-second signed addresses.

## Numbers chosen here (his to change)
7 days. One download per file per link; a new link starts again. The stored copy goes an hour after both are taken, or at 7 days.
The administrator's own downloads are not counted.

## Left out
Emailing the link from the app (optional in the brief; copying it is enough).

## Not proved
- **A successful real export.** Dev has 353 `translations` rows with no shelter, so the export refuses every shelter there; the
  job recorded that failure in words. Whether production has such rows was **not checked**: run
  `node scripts/shelter-export.mjs --shelter <key> --prove --readable --env production` before relying on the button.
- The console buttons were not pressed (they need a product administrator at the second step).
- The storage plan's per-file size limit has not been met by a real file; an over-size upload fails the request in words.

## Seen on the way, not fixed
`main` has `src/lib/i18n/dictionaries/en.ts` and `th.ts` committed with CRLF line endings (arrived with the merge before this
branch's second sync). This change keeps them as they are; putting them back to LF is a small change of its own.
