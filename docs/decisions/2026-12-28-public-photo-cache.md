# Public photos are saved near the visitor by the small program (#phfst t2)

2026-12-28 · branch `claude/phfst-cache`

`logo-worker/photos.mjs` answers `GET /api/photos/<id>` and `/platform/photo/<id>` from the per-region Cache API (no KV: a photo
can be taken off the website, and no copy may outlive its day), keyed by host, route, file, width and WebP choice. It saves only
a 200 image whose `Cache-Control` says `public`, with no cookie.

**Locks.** The program carries none of the app and no database key, so it asks the app Worker: `GET /api/site-lock`
(`worker/site-lock.mjs`), answered before OpenNext from the same host lookup every request already uses, and remembered for 30 s.
Anything but a plain `true` for this kind of photo means nothing is read or written, so an Admin's preview of a locked site is never
left for a stranger, and a copy saved while open stops being served. A shelter is "open" here only if the lookup gave both a shelter
and its state: stricter than the page cache, because a wrongly saved photo stays a day.

**Rejected:** giving the small program the service-role key to look the shelter up itself (a second place holding the database's
master key, and a secret Lutan would have to set on production).

**Accepted:** after a lock, saved photos can still be served for about 90 s at most (30 s here plus the host lookup's 60 s, which
the app itself already has). A photo taken off the website stays saved for up to a day, as the item asked and as browsers already do.

**Order:** deploy the app Worker before the small program. Until `/api/site-lock` exists the program just passes photos through.
