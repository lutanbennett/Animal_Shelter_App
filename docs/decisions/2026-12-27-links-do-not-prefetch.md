# Links do not prefetch (#bslow t7), 2026-12-27

**Problem.** Every page view fetched 15 to 23 other pages ahead of a click (measured 2026-12-26: /bills 23 of 65 requests, /bills/vet-costs 17 of 52, /operations 15 of 47), including three pages of 7 to 9 s each. On one small origin behind a ~20 s Worker timeout those compete with the page the person wants.

**Choice: one wrapper, not per-link props.** `src/components/Link.tsx` wraps `next/link` with `prefetch={false}` by default. All 256 `import Link from "next/link"` lines in `src` now import `@/components/Link`, so the menu (NavLinks), home tiles and every bills page are covered and so is any link added later. A link can still opt in with an explicit `prefetch`. Nothing was left on prefetch deliberately: no link in `src` set the prop.

**Guard.** `no-restricted-imports` in `eslint.config.mjs` now also lists `next/link`, so a bare import fails lint (proved on a scratch file). Only `Link.tsx` carries a disable comment. The existing service-role allow-list block carries the rule, so files on that allow-list are not covered; none of them import Link.

**Cost.** Clicking is no longer pre-warmed; first navigation to a page waits for that page's own fetch.

**Not measured here.** The before figures are the 2026-12-26 ones; the after count was not re-taken in a browser (see PR).
