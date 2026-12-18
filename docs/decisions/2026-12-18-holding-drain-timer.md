# Draining held files on the Worker tick (#emhld t14)

2026-12-18. No migration. `src/lib/holding/drain-sweep.ts`, `sweep-auth.ts`, routes `/api/holding/waiting` and `/api/holding/drain`, `runHoldingDrain` in `worker/index.mjs`.

## Step zero
The drain's gap was real: only `markConnected()` (a filing) and the reconnect callback drained. The note said a cron needed "a per-shelter Drive identity off a request". **It does not need a new one.** The Drive client already picks its shelter from the `x-shelter-id` request header (`actingShelterId()`), which the email intake sets on the Worker's own requests. So the tick makes one request per shelter carrying that header, and everything downstream (`resolveDriveCredentials`, `driveRootFolderId`, the drain) runs as that shelter, environment credentials included. Built from data that already exists.

## Shape
1. Every 15-minute tick the Worker POSTs `/api/holding/waiting` (service-role bearer, as `/api/holding/daily-notice`): the shelters with a held row not yet deleted. Nothing waiting costs one cheap call.
2. For each (at most 20), POST `/api/holding/drain` with `x-shelter-id`. The route checks the Drive connection first: still disconnected, it **skips and writes nothing** (no `last_error` noise on rows); connected, it ends the disconnection (`mark_drive_connected`) and drains up to 10 rows, oldest first.
3. Idempotent for the reason the drain already is: files go under the held row's own id, unique violation counts as done, the held copy is deleted only after filing. A pass racing a filing-path drain cannot double-file.
Every tick, not 02:00 only: reconnect to filing should not take a day. Not a permission.

## Proved on dev (port 3007, dev shelter)
Bad refresh token: a bill and a medical email both answered `held:1`; `/waiting` listed the shelter; `/drain` answered `skipped: Drive not connected ... invalid_grant`, twice, rows untouched. Real token restored, nothing filed: `/drain` answered `filed:2`; a second `/drain` `filed:0`. Rows read back: both held rows have `filed_at`, `filed_to_id` = own id, `held_copy_deleted_at`, `last_error` null; exactly one `bills_inbox` and one `medical_inbox` row each.

## Not done
The Worker function itself ran only as the two routes it calls (no Worker runtime here). Deploying the Worker is a release step.
