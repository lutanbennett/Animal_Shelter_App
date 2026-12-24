# A page added in a release is marked New in its hub (#nvsix t8)

2026-12-24. Lutan, 2026-12-22: a new page drops into its default hub in everyone's layout, and the flag clears when they move it or dismiss it.

- **Step zero.** A page missing from a saved layout already falls back to its default hub: the layout stores only deviations (`nav-layout.ts`, `placements()`), so "no row = default". Only the mark was missing.
- **Where the flag lives, no migration.** "New" is derived: the route registry gains `newSince` (a date, set when a release adds the page). A page is new to a login for 60 days from that date, unless the login moved or replicated it (it then has a layout row, so it is theirs) or dismissed it. Dismissal is a `nav_seen` cookie of page paths (`new-pages.ts`, `hub/[hub]/actions.ts`), so it survives a reload. **Trade-off, said plainly:** the dismissal is per browser, not per login; a second device shows the mark again until it is dismissed there or the 60 days pass. Per login would need a column or table, which is `regst-save-bill`'s migration slot this batch.
- **Layout only.** The mark is applied after the card filter in `hubPageTiles`, so it never shows a page the cards do not open. The dismiss action grants nothing and accepts only paths in the registry.
- **First page marked:** `/management/explorer`. Marks appear on hub tiles only, not the sidebar.
