# `/residents` is gated on `resident.record` at read (#rshel)

**Found:** a login holding exactly `view_translations` opened the `/residents` page shell (search, filters, 0 rows) while `/contacts` went to `/no-access` (PR #2081, measured 2026-12-04). No data was exposed; the doorway had no card.

**Decision:** the page calls `requirePermission("resident.record", "read")`, the activity its own Download button asks and the one `view_residents` carries (`cards.ts`, `opens: "/residents"`). No new card, no grant change, no migration.

**Proved on dev, both directions:** exactly `view_translations` lands on `/no-access`; exactly `view_residents` opens `/residents` with 18 rows.

**Left alone on purpose:** a login holding only `resident.who_and_where` (the Reel and Meme cards) used to open this list and now gets `/no-access`. That follows the `opens:` map, which names no such card as opening `/residents`. `check-permission-catalogue.mjs` now pins `/residents` as guarded instead of exempt.

**Not done here:** the sweep of other uncarded pages (brief deliverable 5).
