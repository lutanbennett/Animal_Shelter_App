# The off-site database dump moves to Cloudflare R2

Lutan, 2026-12-18: move the nightly dump off Google Drive (`2026-12-11-gws-api-policies-read.md`,
its 2026-12-18 section), then, offered R2, Backblaze B2 or OneDrive: *"lets use cloudflare"*.

**Why not the others** (read from the providers' pages on 2026-12-18):
- **OneDrive by API:** Microsoft's API terms, 3(e), say an app may not store "computer system back-up data" there.
- **Backblaze B2:** its acceptable use policy lists "long-term archival storage" as outside intended use; unclear for us.

**R2, as read:** 10 GB free, no download charge, bucket locks, tokens limited to one bucket. No spending cap was
found. Whether a card is required was not stated. Dumps were 3.1 MB, 39 MB for the 14 kept.

**Two steps.** (1) This change: R2 runs beside Drive whenever `BACKUP_R2_*` is set. (2) After a dump fetched
from R2 has been restored: remove the Drive upload, and move the status tile's off-Pi look and
`check-backup-folder.mjs` with it. The Pi's status tile reads the job's own file and needs no change.

**Choices.** Signature v4 is written in `scripts/lib/r2.mjs` (checked against AWS's published example) instead of
adding an SDK. The lock is 13 days, one short of the 14-day retention, because a 14-day lock ends seconds after the
run that wants to delete. The token can still delete once a lock expires; R2 has no upload-only token.
