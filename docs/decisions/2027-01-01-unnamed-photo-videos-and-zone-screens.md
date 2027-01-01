# Unnamed photos: zone, type and video on the screens (#phzon t2, #phtyp t2)

2027-01-01. The screens half of 0679. No migration.

- **Add photos** offers "I don't know who it is" for every folder except Medical (so Shelter, Foster, Adoption, as the login's cards allow).
  After a zone is tapped, "Somewhere in this zone" sits before its enclosures. "Save for later" takes the chosen type, and is not offered on Medical.
- **Videos have no `video_uploads` row.** Its `owner_kind` check has no value for a pending photo, and this stream could not add a migration.
  The start route writes the agreed place, type, login, shelter and size on the Drive resumable session as `appProperties`, which only the app's
  Drive client can set; finish reads them back from the file, inserts the row as the login, then clears the stamp. Cost: an upload that reaches
  Drive but is never finished leaves a file in Unsorted that no sweep knows about.
- **A video needs Drive connected** (chunks cannot be held), as for a resident's video. A video tagged to a named resident from Add photos goes
  through the hub's video routes, so only a login that files through the hub route can; others are told to leave it unnamed.
- **A long zone list** (more than 12 suggestions) gets a name filter and scrolls inside the card, three across. Judged on a 375px screen with the
  threshold lowered, since no dev zone holds more than 12.

## Found, not fixed

- "Assign and approve" still does not approve (already recorded in `2026-12-31-pending-photo-zone-and-type.md`). Seen again: the screen says
  "Photo assigned and approved" and the Adoption video's row has `approved_at` null, so it waits in Resident photos.
