# The sidebar opens hubs; Residents carries its tiles (#nvsix t3, t6)

2026-12-23. Design: `2026-12-22-navigation-two-surfaces.md`; follows `2026-12-23-six-subject-hubs.md`.

- Each subject heading is now one sidebar link to `/hub/<key>`. The accordion is gone (`NavLinks.tsx`); `subject-menu.ts` stays only as the per-login "which headings have something this login opens" rule. A heading with nothing the cards open is not drawn.
- **Operations and Management top links are gone** (props `canOperations`, `canManagement` removed). The `/operations`, `/management` and `/admin` pages are untouched and not redirected: 184 manual references and `recurring-jobs/eligibility.ts` still use them until t9. The Settings link and Photos-to-approve link stay (not named by the brief).
- **Residents is one entry.** The lead link `/residents` stays; the Residents hub heading is not drawn beside it when the login opens `/residents`. `/residents` draws `hubPageTiles(perms, "residents")` above the list (Medical sub-hub included), the same card gate as the hub page; none to show, none drawn. A login that opens a Residents tile but not the list gets the Residents heading linking to `/hub/residents`.
- Reachability: the accordion and the hubs are derived from the same registry placements, so nothing was on the accordion and off a hub except `SUB_PAGES` (reached from their parent page, as before). `check-menu-coverage.mjs`: 39 unreached before and after.
- Found, not fixed: a login holding only `website_photos` is shown the Residents lead link though `/residents` sends it to no-access (existing behaviour of the `sidebar: "lead"` gate).
