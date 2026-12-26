# The app Worker stops uploading source maps (0.61.1)

**What happened.** Every Worker deploy of `0.61.1` would have been refused; test's was: `total sourcemap size is too large, encoded sourcemaps must not exceed 60 MiB (received 61864 KiB) [code: 10021]`. Nothing was half-deployed and the Pi, which serves the app, was not involved. `0.61.0` went through a day earlier.

**Why now.** Wrangler uploads source maps by default from 4.150.0 (4.153.0 is installed; `package.json` asks for `^4.145.0`), so nobody here chose to send them. They grow with the app: the bundle went from 45,984 to 49,166 KiB in this release, which put most of Management and Admin into Lao.

**The choice.** `"upload_source_maps": false` at the top level of `wrangler.jsonc`, on Lutan's yes. Measured: 34.9 of the 38.0 MiB of source text in the map is OpenNext's `handler.mjs`, already minified, so a stack trace was only ever mapped back to minified code. What is lost is exact lines for our own `worker/*.mjs` in Cloudflare's logs. Trimming the map instead was not taken: it needs a step of our own between bundling and upload, for a map that says little.

**Guard.** `scripts/worker-source-maps.test.mjs` reads the setting through Wrangler for test, UAT and production.

**The next limit, for whoever is adding languages or pages.** Cloudflare's limit on the Worker itself is 64 MiB uncompressed, with no compressed limit (its limits page, read 2026-12-26). `0.61.1` is 48.0 MiB. It was 44.0 at `0.60.0` two days earlier. That one cannot be switched off.
