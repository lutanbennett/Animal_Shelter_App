# Draining the holding area (#emhld t3, t11)

2026-12-18. Migration `0565_held_files_bill_sender.sql`; code `src/lib/holding/drain-core.ts` (pure, tested), `drain-held.ts`.

## t11: columns, not "file with no supplier"
`held_files` gained `supplier_id`, `email_sender_check`, `email_auth_results`, `email_received_at`, the same shapes as `bills_inbox` (0544, 0550). The
bills email route records them when it holds, so a drained bill is the card the live path would have made. Columns beat the alternative because the
sender check is what keeps an unlisted sender's bill apart for review; dropping it would put such a bill in the ordinary list.

## t3: how a file is drained
1. Download from the platform's Drive; file into the shelter's Drive and its inbox under **the held row's own id** (`bills_inbox.id` / `medical_inbox.id`
   = `held_files.id`). A retry meets the row it already made (unique violation = done), so nothing is filed twice. A bill's attachment is looked for before
   uploading again.
2. Set `filed_at` and `filed_to_id`. 3. Only then delete the held copy (Drive 404 counts as gone) and set `held_copy_deleted_at`.
A crash between steps leaves a state the next run finishes. Failures go in `last_error`; the file keeps waiting. `record` rows are left (no inbox yet, t7).

## What triggers it, and why
**Two triggers, both on a request that knows the shelter and has just seen its Drive work:** (a) `markConnected()`, which every successful live filing
already calls, and (b) the Google connect callback after a Drive reconnect. Each drains up to 3 files, oldest first, so a request is never long.
**Not a cron yet**: the Drive client acts as the request's shelter, and the cron has none; a per-shelter identity is a separate piece (task t14).
The cost: after a reconnect with no new traffic, the files go at the reconnect press itself (b), which is the ordinary case.
Reconnects through env credentials (no callback) wait for the next filing.

## Not driven
Dev has no `BACKUP_GOOGLE_OAUTH_*` / `PLATFORM_DRIVE_FOLDER_ID`, so a held file cannot be created there; the end-to-end proof (bad token, restore, once) is
`pending` for a place that has them. The ordering and idempotency are covered by `drain-core.test.mjs`.
