# A photo with no animal's name records a zone, a type and whether it is a video (#phzon t1, #phtyp t1)

2026-12-31. Migration 0679: the data half only. The Add photos and "Who's in the photo" screens are #phzon t2 and #phtyp t2.

- **Zone.** `pending_photos.zone_id` is read only when there is no enclosure; `pending_photo_candidates()` then suggests whoever lived anywhere in
  the zone at `taken_at`, by the same instant rule as for an enclosure. The route stores a zone only when no enclosure is given.
- **Type.** `photo_type` is Shelter, Foster or Adoption (check constraint); every existing row is Shelter. Assigning files the photo in that type's
  folder, in the database and in Drive. The route refuses Medical and any type `photoCategoriesFor()` does not give the login.
- **Video.** `media_kind` carries it to `attachments`, and a video never becomes the profile photo. **The upload route still takes pictures only**:
  videos need the video signature check and probably the resumable path, which is #phtyp t2's "take videos there".
- **Held while Drive is disconnected (0587).** `held_files` keeps the zone (`record_zone_id`) and the type (`record_folder`); video is read off the
  mime type. A zone removed meanwhile is filed under "No place given", as an enclosure is.
- **Not access inputs.** No policy reads zone or type. So a login holding only Add Shelter Photos could, writing to the database directly, file a
  pending row typed Foster; it still needs an approver to name the animal. The app's route refuses it.

## Found, not fixed

- **"Assign and approve" does not approve.** 0346 removed approve-on-save from `attachments_approval_stamp()`, but `assign_pending_photo()` (0218,
  restated 0593 and 0679) and `assignPendingPhoto` still assume it: with `p_approve` true the new rows have `approved_at` null, so they wait in the
  photo queue, while the resident's empty profile photo is set to the file. Seen in `scripts/check-pending-photo-zone-type.mjs` on dev. Not changed
  here: it is its own fix.
- `scripts/check-pending-photos.mjs` (0218's harness) fails on dev before reaching its assertions: it sends no shelter header.
