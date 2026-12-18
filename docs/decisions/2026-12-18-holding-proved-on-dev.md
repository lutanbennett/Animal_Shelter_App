# Holding proved end to end on dev; test and UAT settings (#emhld t5, t12)

2026-12-18. No code changed.

## t5: driven on dev (port 3005, the dev shelter)
1. Dev server started with `GOOGLE_OAUTH_REFRESH_TOKEN` set to a bad value (a shell value beats `.env.local`), so the shelter's Drive reads as disconnected.
2. A bill and a medical document (one-page PDFs) POSTed to `/api/bills/email` and `/api/medical/email` with the service-role bearer: both answered `held:1`.
3. Rows read back: two `held_files` rows, `filed_at` null, a platform Drive file id each.
4. Server restarted with the real token; one further medical email (a new document) answered `filed:1`, and that filing drained the two held files.
5. Rows read back: each held row has `filed_at`, `filed_to_id` = its own id, `held_copy_deleted_at` set, `last_error` null. Exactly one `bills_inbox` row (id = the held id) and one `medical_inbox` row (id = the held id, source email, a Drive file id) exist. The drain opened no second row.
No fault found. The 2026-12-18 drain note said dev lacked the platform settings; the main checkout's `.env.local` has them (same values as production's deploy file). The **worktree** `.env.local` did not, because `worktree.mjs` copies it at creation: a stream proving holding must copy those four keys in first.

## t12: what test and UAT hold
Needed: `PLATFORM_DRIVE_FOLDER_ID` and `BACKUP_GOOGLE_OAUTH_CLIENT_ID`, `_CLIENT_SECRET`, `_REFRESH_TOKEN` (read by `platformFolderId()` and `fromPlatform()`). `.env.deploy.test` and `.env.deploy.uat` hold none of them, and **nothing needs adding**: `deploy.mjs --env test|uat --secrets --plan`, run from the main checkout, shows all four as `push ... <- .env.local (DEV value)`, because an empty key falls through to `.env.local`. The values are therefore dev's, which equal production's platform identity and folder.
- Not verified: whether the live test/UAT Workers already carry them (needs `wrangler secret list`, Lutan's `npx`). They arrive at the next test/UAT secrets push from a checkout whose `.env.local` has them; a push from a worktree with a stale `.env.local` would push nothing.
- Not done on purpose: copying production's backup identity into two more files would only duplicate a secret. Held files from test/UAT land in production's platform folder under per-shelter subfolders; separate folders would be a decision for Lutan, not needed for holding to work.
