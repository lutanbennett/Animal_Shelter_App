# Resident care: the cards leave the Residents page (#rslst t1)

Lutan, 2026-12-26: the Residents page should be the list and its filters only; the cards need a new home, not in front of the list.

- `src/app/residents/page.tsx` no longer draws the Residents subject's tiles.
- `src/app/NavLinks.tsx` draws **Resident care** (`/hub/residents`) directly under Residents in the lead group, only when the login opens `/residents` and at least one page under the Residents subject (`hubs` is already filtered by the login's cards and layout). A login that cannot open the list keeps the existing subject link, labelled Residents, so nothing is drawn twice.
- No role is named; the gate is the same card-derived `hubs` and `openPaths` the other subject links use.
- Wording: `nav.residentCare` in en, th and lo. The Thai and Lao wording has not been read by a native speaker.
- Replaces one line of `2026-12-22-navigation-two-surfaces.md` (tiles on the Residents page).
- Found, not fixed: the hub page's own heading still reads "Residents"; renaming it "Resident care" (the item's detail mentions it) was outside this task's numbered deliverables.
- Found: a login holding only `view_residents` still gets the link, because that card opens one care page (Awaiting a document). So "list only, no link" could not be driven with that card; the link follows the rule as written.
