# The shelter logo is kept in the Worker's cache (#lgcch)

**Fault:** `/api/shelter-logo` answered `cf-cache-status: DYNAMIC` on every request, about 1.7 s on production and 2.0 s on test, though the route sends `public, max-age=...`. Cloudflare does not cache an extensionless path on `Cache-Control` alone.

**Change:** `worker/index.mjs` `serveLogo()` keeps a 200, cookie-free, `public` + `max-age` response in `caches.default`, keyed by the full URL (host plus `?v=<file id>`), and passes the origin's own `Cache-Control` on. It sits ahead of the page-cache guard on purpose: the logo is served signed out whether the site is open or locked, so `siteIsOpenForCache` must not decide it. Which logo is chosen is untouched (#mlogo), as are the mail side (#rmaud) and the tunnel (#tnstl).

**Measured on test (deployed from this branch, 2026-12-12):** before, 4 runs 1.98-2.17 s, DYNAMIC, `x-lanna-cache: BYPASS`. After, the same `?v=` URL: miss 3.97 s, miss 2.15 s, then 0.105 s and 0.096 s, `cf-cache-status: HIT`. Caches are per data centre and not instantly shared, so a URL can alternate miss and hit for a while (seen with no `?v`).

**Not done:** a miss is still ~2 s (the Supabase and Drive chain behind the route). That is task 3 on #lgcch, left open: warm requests, which is what a person sees on every page after the first, are now ~0.1 s.
