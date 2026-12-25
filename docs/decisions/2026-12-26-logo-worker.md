# The shelter logo is served by its own small Worker (#lgcch t6)

**Fault:** `/api/shelter-logo` was kept in `caches.default` by the app's Worker (2026-12-12), but every request, a cache hit included, still had to start that Worker, which carries the whole app. Cold, that cost 1.2-2.4 s, and it showed in release mail (Lutan, 2026-12-26: over 5 s).

**Change:** `logo-worker/` is a Worker with none of the app in it. On a route for `<host>/api/shelter-logo` it reads the same cache entry the app Worker writes and answers it. On a miss, or anything that is not a GET of that path, it hands the request to the app Worker through a service binding (`APP`), which does what it always did (resolves the host to a shelter, serves the file, stores it). `worker/logo-key.mjs` is the one definition of the cache key, imported by both Workers, so they cannot drift.

**Why no shelter can get another's logo:** the key is the full URL, host included, and the small Worker never chooses a file: a hit is a copy the app already served for that host, and a miss is the app's own decision. The old route in the app is unchanged and remains the fallback; if the small Worker is removed its routes simply stop matching.

**Established on test, not assumed:** a route on a host takes the path ahead of the app Worker's `custom_domain` on the same host (`x-lanna-served-by: logo-worker` on `test.lannacare.org`). No new DNS or hostname was needed. The app and release mail already link `/api/shelter-logo` on the shelter's own host, so nothing in the app needed repointing: the route is what points them at it.

**Caching headers:** unchanged, passed through from the app's response. A URL carrying the current `?v=<file id>` is `public, max-age=86400`-class (immutable, a logo changes about never); one without is `public, max-age=300` so a replaced logo shows soon. The edge may keep it longer than the browser does (`max-age=14400` was seen on a hit). The `?w=` WebP key is kept.

**A new shelter's host:** it needs a route line in `logo-worker/wrangler.jsonc` (production lists the four current hosts) and a redeploy of `lanna-logo`. A host without one is not broken: it is served by the app Worker as before, just not by the fast path. Not automated (the app's own deploy re-asserts console-attached hosts; this Worker has no such step). Worth a backlog task if shelters are added often; for the planner to file.

**Deploys:** `cd logo-worker; node ../node_modules/wrangler/bin/wrangler.js deploy --env test|uat|production`. Test is deployed and measured (see the test plan). UAT and production are config only here; production is Lutan's (t7). The app Worker must be deployed first or at the same release for production, since the small Worker's miss path calls it by name (`lanna-animal-care`).

**Not changed:** a true miss still costs the full chain on the first load after a replace or a cache eviction; this removes the cold start from every other load.
