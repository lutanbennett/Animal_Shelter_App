# Private photos are kept by the browser for 5 minutes (#phstd t4)

**Decided 2027-01-02.** Until now every private photo (anything not on the public site) was sent
`private, no-store`, so going back to a page downloaded every picture again, each one re-checked.

**Now:** `Cache-Control: private, max-age=300` (`PRIVATE_PHOTO_CACHE`, `src/lib/photos/cache-headers.ts`), used by
both private paths in `src/lib/photos/serve-photo.ts` (the Pi's Drive mirror and Drive itself).

**Lutan's yes, and its cost, agreed knowingly on 2027-01-02:** on a shared computer, a photo may stay in the
browser for up to 5 minutes after someone signs out. The same holds for a login whose access is removed: a photo
it already loaded stays viewable in that browser for up to 5 minutes.

**What does not change:**
- It stays `private`: never `public`, never `s-maxage`, so no shared cache (Cloudflare, a proxy) may keep it.
  `cache-headers.test.mjs` refuses either.
- Nothing private is put in the edge Cache API or on the Pi's disk cache; both still hold public files only.
- Public photos keep their own headers, untouched. A not-found answer is still `no-store`.
- The server and database checks are unchanged; the cache only spares a repeat download in the same browser.
