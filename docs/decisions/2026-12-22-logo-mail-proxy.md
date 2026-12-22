# 2026-12-22: does a mail client's image proxy fetch the logo once per image or once per recipient? (#lgcch t4)

**Answer: not established as "once per image"; plan for "at most once per recipient per day, possibly shared".** It does not matter for the design, because the origin is already cheap on a repeat hit.

## What is documented, and what is not
- **Documented (secondary sources, 2013-14, no Google page found):** Gmail loads images through its proxy (googleusercontent) and caches them. Word to the Wise
  (wordtothewise.com/2013/12/gmail-deploys-image-proxy-servers) says only the first load reaches the sender; Movable Ink reports caching "up to a day".
- **Sources disagree on scope:** ClickZ says at most once **per recipient**; Smart Insights says once per image URL, shared across recipients (unique URLs defeat the sharing).
  **No authoritative Google statement of the cache key or of Cache-Control handling was found.** Outlook and Apple Mail were not researched.
- **Inference, not measured:** a proxy keyed on the URL would share one fetch across recipients here, because the URL is identical for everyone.
  I could not measure it: that needs a real send to Gmail accounts and the origin's access log, and no production release has mailed since #rmaud t11.

## What our route sends (read from the code)
- URL: `https://<shelter host>/api/shelter-logo?v=<file id>` (`src/lib/mail-logo.ts:34`). **Same for every recipient of a shelter** - nothing per-recipient, so a shared cache can share it.
- Headers: a request carrying the current `?v=` gets the long cache lifetime from `servePhoto`; one without it gets `public, max-age=300` (`route.ts:29`).
  Cloudflare now edge-caches it (#lgcch t1/t2, 0.07-0.1 s warm), so even a proxy that fetches once per recipient mostly hits the edge, not the Pi.
- No code change made: the headers already let a proxy cache once.

## For t3 (cut the miss chain)
A proxy may hide some fetches but cannot be relied on to, and the app's own pages are unaffected by it. t3 stays conditional on a measured slow **miss**;
this finding does not make it more or less needed. The edge cache already caps the cost of per-recipient fetches.
