# Website-update photos on the review screen (#advid)

**Cause, read on dev before changing anything:** both `/api/photos/<id>?w=400` requests on `/website-updates` returned 404.

**The fix is in `can_see_drive_file`, not `is_known_drive_file`** (0498). The item and brief named `is_known_drive_file`, but the
photo route has called `can_see_drive_file` since 0193. `is_known_drive_file` has no caller in `src/` or `worker/`, so it is not changed.

**Access:** one branch, no extra permission test. The function is `security invoker`, so 0482's own policies decide
(`resident.adoption_news` at read, plus shelter scope). Measured on dev: a login holding only `adoption_news` gets 200; signed out and a
login holding only `website_photos` get 404. `is_public_drive_file` is unchanged.

**Video does not reach this screen.** The anonymous form accepts images only, and its upload route checks the file's own bytes against the
image types. The form that accepts video is the signed-in `/adopter-update` one, which files onto the resident and does not feed this inbox.
So there is no video question to put to Lutan for this fault.

**Other tables since 0441:** no other one has its files shown through the photo proxy. `document_uploads` and `drive_file_sizes` are never rendered from it.

**The check script, fixed in a third PR:** `scripts/check-can-see-drive-file.mjs` sent no shelter header, so since 0392 every signed-in
row saw 0 ids and agreed on nothing. It now sends one, and fails if no login sees any file.

**Second PR:** a photo that fails to load is replaced by a tile saying so, with the file name. The image's `ref` also checks
`complete && naturalWidth === 0`, because a server-rendered image can fail before React attaches `onError`.
