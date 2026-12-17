# The holding area: schema first (#emhld t1)

2026-12-17. Migration `0561_holding_area.sql`, harness `supabase/harness/0561_holding_area_harness.sql`, helper
`src/lib/google/holding-folder.ts`. The behaviour was settled by Lutan on 2026-12-16 (the `#emhld` backlog line); this is only its shape.

## What the code could not already say
Never connected is answerable today (`neverConnected()`: no live `shelter_drive_credentials` row and not `uses_environment_google`).
**When a disconnection began was recorded nowhere.** `token_status='dead'` has no first-seen time (`last_checked_at` moves every tick), a
shelter on environment credentials has no row at all, and upload routes learn of a disconnection from a live Google call. So the time is
its own column, `drive_holding.disconnected_since`, set by the app.

## Shape
- `drive_holding` (one row per shelter): `disconnected_since`, `cap_bytes` (default 200 MB; changed only by the service role, no screen),
  `holding_folder_id`, `alerted_at` (for t5).
- `held_files`: shelter, inbox (`bills`, `medical`, `record`), sender, recipient, subject, message id, uploader, file name, type, size,
  `platform_file_id`, `filed_at`, `filed_to_id`, `held_copy_deleted_at`, `last_error`.
- The Drive id columns avoid the `*drive_file_id` names on purpose: the dead-link walk asks those of the shelter's Drive.
- No login has any grant on either table. Admin's only window is `held_files_summary()` (waiting, bytes, disconnected since, cap), gated by
  `is_admin()`. An `is_admin()` select policy was rejected: it would let Admin read senders and subjects, and the rule is a count.
- The limits are a `before insert` trigger (`held_files.not_disconnected`, `held_files.expired` at 7 days, `held_files.full`), so every
  writer meets them. The cap counts waiting files only, and the row lock stops two arrivals both taking the last of it.
- Reconnect clears the time; held files stay. A later disconnection starts a new 7 days.

## Specification for t2 (the bills and medical email routes)
1. Run the existing sender, type, size and signed-domain checks first, as today.
2. Try the normal path. Hold only on `DriveNotConnectedError` with `neverConnected === false`. Any other failure, and never connected,
   keep today's behaviour (500, the Worker bounces). On a successful Drive write call `mark_drive_connected(shelter)`.
3. To hold, with the service role: `mark_drive_disconnected(shelter)` (returns the first time); refuse if 7 days have passed or the size
   would exceed the cap, before uploading; `ensureHoldingFolder(shelterKey, platformFolderId(), …)` with `getPlatformDriveClient()`
   (`saveIfUnset`: update `holding_folder_id` where it is null, then re-read); upload there with the platform client; insert `held_files`
   with `email_message_id` = `<Message-ID>#<n>` and `size_bytes`.
4. If the insert fails, delete the uploaded copy. `held_files.full` / `.expired`: answer as today so the sender is told. A unique violation
   means it is already held: success. Skip a message already in `bills_inbox` / `medical_inbox` too.
5. Accept the email (2xx) only after the row is written.
6. The platform client must never fall back to a shelter's account (`fromPlatform()` already refuses).

## Left for later tasks
- t3 (drain): file each waiting row once, set `filed_at`/`filed_to_id` before deleting the held copy and setting `held_copy_deleted_at`.
- t4 (message): non-Admins cannot read the count or `disconnected_since`. The backlog line says the signed-in message counts files and
  days left; the brief for t1 says only Admins see a count. t4 must settle that and, if everyone sees it, add a function (a migration).
- t6 onwards: a record upload needs to say which record it belongs to; those columns are not here.
- Noticing a disconnection when nothing is uploaded or emailed (t5's Admin mail) means the 15-minute token check calling the mark functions.
