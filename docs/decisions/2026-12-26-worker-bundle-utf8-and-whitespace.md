# The Worker bundle is re-printed in utf8 without spare spacing (#cfsiz t1)

**Measured, `wrangler deploy --dry-run` / the real test deploy, same build, 2026-12-26:** Total Upload **49,170 KiB -> 36,949 KiB** (gzip 9,924 -> 9,119). About 12.2 MiB saved. Machine load was not otherwise measured; sizes do not depend on it.

**Why a re-print step.** OpenNext already minifies whitespace in its own `handler.mjs`, but Wrangler then bundles `worker/index.mjs` again with esbuild's default `charset: ascii`, which writes every Thai or Lao letter as a six-byte `\uXXXX` escape, and leaves the whitespace. Wrangler has no `charset` option, and OpenNext's bundle is a step earlier, so changing it would not help. 1.5 million escapes were counted in the old bundle; the new one holds 4 (not letters).

**What it does.** `scripts/deploy.mjs` runs `wrangler deploy --dry-run --outdir .open-next/worker-shrunk`, `scripts/lib/shrink-worker.mjs` re-prints `index.js` with esbuild `transform` (`charset: utf8`, `minifyWhitespace`), then `wrangler deploy <that file> --no-bundle` with the same arguments. Nothing is renamed and no syntax is rewritten (identifier and syntax minification are off), so error messages and function names are as before.

**Proof on test (version 8e9e97d7):** the Thai pages read as Thai, no mojibake; the deployed file holds 1.0M Thai and 0.5M Lao letters and no escapes. Lao on screen sits behind sign-in (Management, Admin) and was not walked: left for a person.

**Not covered:** `npm run preview` and a bare `wrangler deploy` do not re-print, they keep the old size.
