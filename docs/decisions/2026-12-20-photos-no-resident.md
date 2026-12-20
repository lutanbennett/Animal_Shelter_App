# Holding a photo with no resident, and the Admin list of held files (#hldrs t3, #rvhub t3)

2026-12-20. Step zero: `/api/photos/pending` did not call `holdableUpload` (grep empty), no decision file named it, and `held_files` admitted seven owner types, none for a photo with no resident. The gap was there. Pattern: `2026-12-20-holding-photo-doors.md`, `2026-12-20-bills-loose-ends.md`.

## What changed
- **0587** admits `pending_photo` as an eighth `record_owner_type`. `record_owner_id` is the enclosure (no foreign key, so a removed enclosure never blocks or loses the file) or null for "saved for later"; `record_date` is the day taken (required for this type) and `uploaded_by` is who took it. `held_files_record_has_owner` is restated: the owner id may be null only for this type. `record_files_waiting()` and the missing-documents view are NOT restated: a pending photo is a record in neither, so they answer nothing, as before.
- **Route**: every present check (card, file, signature, enclosure resolves for the login) runs first, in the same order; only the Drive step is inside the catch that holds. Place or no place both work. Full / expired answer 503 in words; never-connected rethrows as before.
- **Drain** (`filePendingPhoto`): files once in `Unsorted/<enclosure name>` or the no-place folder, makes the one `pending_photos` row under the held row's own id (so a second pass meets it) with `uploaded_by` the person who took it and `taken_at` the moment it was taken. **Enclosure renamed since:** filed under its name now. **Enclosure removed since:** filed under no place with no enclosure on the row, never lost and never refused (`held-pending-photo.ts`, tested). **Person no longer known:** the file keeps waiting with that reason in `last_error`, as the other types do.
- **Timer** (`shelterIdsWithWaiting`) listed only the `bills` and `medical` inboxes, so a held `record` file waited for the next upload or reconnection (the gap PR #2580 found). It now lists `record` too.
- **Add photos**: the choice of a place and "saved for later" is open while disconnected. A held tag reads "Held until Google Drive is connected again", the heading and the Done sentence say held, not saved. Full and expired come from the route as their own sentences; never-connected keeps its own ("Photo storage is not connected").
- **Admin list**: `held_files_list()` (0587) asks `is_admin()` like `held_files_summary()`, for the shelter being served, returns no contents and no platform file id. `/admin/held-files` (Admin only, route registry `adminOnly`) shows what each is, which record, who added it, when the holding area closes (disconnection + 7 days), and the last reason. **Try again now** calls the same `drainThisShelter()` the timer calls: it checks the connection first and writes nothing for a shelter whose Drive still fails, and a pass never files twice, so it is safe to press twice. The What is waiting tile `files.held` now opens it.

## Not public, not on any resident (deliverable 5)
Proved on dev: while held, `pending_photos` had no row and no `attachments` row existed; after the pass each held row has exactly one `pending_photos` row (no approval state, no resident, no public view reads it) and the photos showed under Who's in the photo.

## Expiry
A held file itself is not deleted at 7 days; the holding area stops taking new files then. The list therefore shows when the area closes, not a per-file deletion date.

## Found, not fixed
- The held list shows the adder by display name, else email address (`appUserLabel`), as other Admin pages do.
- A held file whose owner type is `record` and `last_error` set shows its reason raw (a message from the drain); no translation of those messages exists.
