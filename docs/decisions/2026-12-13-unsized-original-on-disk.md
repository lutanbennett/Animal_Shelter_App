# A public photo's original is kept on the Pi's disk too (#phorg, #lgcch)

**Fault:** `serve-photo.ts` read and wrote the Pi's disk copy only when `?w=` was given, so the unsized original (the shelter logo, asked for that way to keep its transparency) was fetched from Google Drive on every request.

**Change:** the original is cached under the key `orig`, on the same terms as a size: only for a file `is_public_drive_file` approved, read only after that answer. A private or signed-in file is never written (the write is behind `isPublicFile`, and it is still sent `private, no-store`). The original is returned in its uploaded type; it is never negotiated to WebP. The stand-in original served while a size is not made yet is still not stored.

**The logo at the edge while a website is locked (#phorg t2): yes, and it already is.** The 2026-12-12 Worker cache (`2026-12-12-shelter-logo-kept-by-the-worker.md`) sits ahead of the website-state guard. The route is public by the 2026-12-09 ruling, serves one file per shelter and never page content, so there is nothing a lock protects. No new ruling is needed.

**Found on the way:** the logo's edge key was the URL alone, while `?w=` answers WebP to a browser that accepts it and the Cache API ignores `Vary`. A share-card crawler could be handed a browser's WebP. The format is now part of the key.

**Not done:** the Supabase round trips on a miss are not collapsed (#lgcch t3). Whether a mail proxy asks the origin once per image (#lgcch t4) was not measured: it needs a real mail sent and the origin's request log read.
