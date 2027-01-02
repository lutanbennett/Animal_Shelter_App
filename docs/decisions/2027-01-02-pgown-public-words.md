# Every public page shares one small words file (#pgown t6), 2027-01-02

Extends the /adopt trial (`2026-12-31-pgown-wording-trial.md`) to the whole public website, as Lutan answered on
2027-01-02 ("PUBLIC"). Staff pages are unchanged: they still load the whole language.

## What changed

- `src/lib/i18n/page-words.ts` now holds one list, `PUBLIC_WORDS`, and `pageSlice()` answers true for **every address
  `isPublicPage()` answers true for**, in any language (`/th/...`, `/lo/...`). So the set of sliced pages is the same
  list the proxy, the chrome gate and the Worker already use: a public page added later is sliced without touching this
  file, and the test (below) then checks its words.
- `scripts/build-content.mjs` writes one file per language, `.page-words/public.<lang>.json`; `I18nProvider` loads it.
- The 29 public pages are the 28 `page.tsx` files under `PUBLIC_PAGE_PREFIXES` plus the home page `/` (which is also the
  locked landing).

## Sizes (compressed, measured on the built files)

| | English | Thai | Lao |
|---|---|---|---|
| Whole language (before, from the trial) | 193 KB | 233 KB | - |
| Public slice, gzip | 8.8 KB | 10.5 KB | 10.1 KB |
| Public slice, brotli | 7.6 KB | 9.2 KB | 8.8 KB |

The /adopt-only trial file was about 5 KB; the shared file is about 4 KB larger and is fetched once for the whole site.

## The test

`page-words.test.mjs` now walks every public route file (page, layout, loading, error, not-found) plus the root layout
parts drawn outside `PublicPathGate` (including `HoldingBanner` and `RecentVisitRecorder`, drawn for a signed-in login on
a public page), and reads a part written `t.x`, `t["x"]`, or taken apart as `const { x, y: z } = t` /
`= useI18n().t`. It also checks files that take a `Dictionary` as a prop (`format.ts` reads `t.format` that way), which
the trial skipped. Proven by planting `const { bills } = t` in `src/app/donate/CopyButton.tsx`: the test failed naming
`t.bills`, and passed again with it removed.

## Parts in the slice

`common, header, format, share, websiteUpdate, adopt, ourWork, appeals, donateWays, animalReport, desexing`.
