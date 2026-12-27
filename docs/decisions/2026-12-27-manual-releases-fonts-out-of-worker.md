# The manual, release notes and PDF fonts are data, not code (#cfsiz t5)

**What was wrong.** Cloudflare limits the Worker to 64 MiB. Measured on 2026-12-27 with #2832's instrument
(wrangler dry run, then `scripts/lib/shrink-worker.mjs`), the release notes sat in it twice (the app and
`worker/release-mail.mjs`, about 317 KiB each), the manual twice (the page and the PDF route, about 300 KiB
each), the PDF fonts as base64 in several copies (about 700 KiB), and fontkit's Brotli dictionary three times
(454 KiB each).

**What it is now.**

- `src/lib/manual/en.ts` and `src/lib/releases.ts` are still the files a person edits. `scripts/build-content.mjs`,
  run by `next.config.ts`, writes them as JSON into `.content/<hash>/` and the hash into the build. The pages read
  it when opened (`src/lib/content/`). `next dev` imports the source instead, so edits show at once. The hash
  folder means a server still running the old build keeps reading its own files while the Pi builds the new one.
- On the Worker the files are copied into the static assets by `scripts/locked-opennext-build.mjs`.
  `wrangler.jsonc` runs the Worker first for `/_content/*` and `worker/index.mjs` refuses it, so they are not
  public. On the Pi they are outside `public/`.
- The four PDF fonts are `.ttf` files in `public/fonts/pdf/`. Server code reads them on first render, the tag
  and meme pages fetch them.
- `brotli/decompress.js` is aliased to a stub: fontkit uses it only for WOFF2 and the app gives it TTF only.

**Not done.** `src/lib/donations/assets/seal.ts` (an image, about 170 KiB twice) is the same shape and was not asked for.
