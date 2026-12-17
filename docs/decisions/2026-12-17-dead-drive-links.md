# Dead Drive links: the stored result, the card and the app half (#dlnkc t1, 0555)

## Step zero
Nothing already stored a result: `check-drive-ids.mjs` only prints.

## The card
No existing card fits. `storage_usage()` is Admin only (`0496`), and `files.browse` is read only, so it cannot gate a
Clear. New activity `files.dead_links` (level: Read sees, Edit clears) and card `drive_links`, "Drive links", given to
no role. It opens `/management/drive-links`, a read-only page built here, because a card that opens nothing is not
allowed and `/admin/status` is Admin only (`2026-11-17-system-status-admin-only.md`), so a card holder cannot see the
tile. Admin sees the page through the bypass.

## Where the nightly job runs
The **Cloudflare Worker cron**: `worker/index.mjs` `scheduled` (triggers in `wrangler.jsonc`). Its stage posts to an
app route in-process with the service-role bearer, as `runCalendarSweep` does to `/api/calendar/sweep`
(`src/app/api/calendar/sweep/route.ts`). The route runs app code, so it can use each shelter's own Google account
(`decideCredentials()` in `src/lib/google/shelter-drive-decide.ts`, stored rows as `checkShelterDriveTokens()` in
`shelter-drive-tokens.ts` reads them). The Pi is not needed.

**The limit:** all cron stages share 50 subrequests (`worker/subrequests.mjs`). One shelter of about 1,600 ids costs
about 21: one `drive_ids_stored` call, one credentials read, one token, 17 Drive batches of 100, one record. So: **one
shelter per tick**, the one checked longest ago (or never) and more than 20 hours back; guard on `meter.left` like the
other late stages; keep `askAll`'s retries low, since each retry is another request.

## What the database gives batch 9
- `drive_link_checks(shelter_id, checked_at, ids_asked, ids_unasked)`: the latest run, one row a shelter.
- `drive_dead_links(id, shelter_id, table_name, column_name, row_id, dead_drive_id, kind 'ledger'|'app_link', answer)`.
- `drive_ids_stored(p_shelter)` (service role): `table_name, column_name, row_id, drive_id`. `platform_content` is left
  out (the platform's files), as is any table with no `shelter_id` other than `shelters`.
- `record_drive_link_check(p_shelter, p_asked, p_unasked, p_dead)` (service role): `p_dead` is
  `[{table, column, row_id, drive_id, answer}]`, `answer` `404` or `trashed` (`classify()` "gone" only). The database
  decides `kind`. It replaces the previous result.
- `clear_dead_drive_sizes()` (login, needs `files.dead_links` edit): deletes the dead ledger rows, returns the count.
  It refuses nothing per row: app links are never touched. Refusal key `drive_links.not_allowed`.

## What t2 must build
1. The route and cron stage above, using `askAll`/`batchBody`/`parseBatch` from `scripts/lib/drive-id-check.mjs` (move
   it under `src/lib` if the route cannot import it). A shelter with no usable account records its ids as unasked,
   never as dead. Add a test that the SQL pattern in `0555` still equals `DRIVE_ID_COLUMN`.
2. The count and the date checked on the Drive storage tile (`health-tiles.tsx`). `AllocationTile` draws only for a
   shelter on the platform's storage; `DriveSpaceTile` is the other branch, so put it on both. Link to the page.
3. The Clear button on `/management/drive-links`, drawn only for `can(perms, "files.dead_links", "edit")`, the
   activity the RPC asks. None for app links.
4. Plain names for each row (what it is, where to open it) instead of `table.column`; a release note; update the manual
   topic, which says the check does not run yet.

Repoint and remove-link (t3) need their own functions. Clearing removes a size row even if the file has since been
restored from the bin; the gauge then misses it until the next full count.
