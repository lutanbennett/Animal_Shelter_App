# Database dumps go to Cloudflare R2 only (#wsadd t9)

Lutan, 2026-12-28: "do wsadd t9 now". A dump fetched from R2 had restored whole the same day
(2026-12-28-restore-rehearsal-rls-definer.md), which was the condition set in 2026-12-18-backups-to-r2.md.

- `backup.mjs` no longer uploads to Drive, and refuses before the dump if `BACKUP_R2_*` is not set. The Pi keeps its local copy.
- Nothing on Drive is deleted or pruned. The old dumps stay where they are.
- The Daily backup tile still reads the job's status file on the Pi; off the Pi it lists the bucket. So `BACKUP_R2_*`
  moved from tools-only to Worker and Pi: the app now holds the bucket token (Object Read & Write). The bucket lock
  stops it deleting recent dumps. A separate read-only token would narrow this; not done.
- `check-backup-folder.mjs`, `lib/backup-folder.mjs` and `BACKUP_DRIVE_FOLDER_ID` are retired. `check-backup-reach.mjs` asks R2 only.
  No workflow or release-procedure step called the retired check.
- `BACKUP_GOOGLE_OAUTH_*` stays: it is the platform account's identity for platform files.
- Reaches the Pi only with the next release; that release's Worker deploy needs `--secrets`.
