# The awaiting-document list (#nodoc t45)

One page, `/awaiting-documents`, reads `records_awaiting_document` (0577) with the SIGNED-IN client, oldest first, paged at 50 by
`record_date, record_id`. No migration, no change to the view. t46 (are imported bills left off) is Lutan's and is NOT answered here:
the list shows what the view shows.

- **Filters and search** are a plain GET form (`src/components/AwaitingFilters.tsx`, knows nothing of the page) so the filter is in the
  address and the review hub (#rvhub) can reuse it. Type (with an "All bills" choice = `like 'bill%'`, the chasing queue of #bphfl t6),
  date range on `record_date`, search `ilike` on the view's `search_text` (supplier, note, amount, animal name).
- **Who opens it:** `canOpenAwaiting` in `src/lib/awaiting/access.ts`: any of `bills.all`, `medical.blood_tests` read, `medical.visits` read,
  `resident.record` read. The route registry names at most two activities, so the page is not a registry entry; it is PINNED in
  `check-permission-catalogue.mjs` with its own guard. Consequence: it is not a menu tile. **Where it belongs in the menu is not
  established**; for now it is a link beside the bills list's filters. Rows are filtered by the database per card regardless.
- **Row buttons** (`addLinkFor`): bills need `bills.correct`, blood test `medical.blood_tests` edit (+ resident read, link to the
  resident), visit `medical.visits` edit, resident photo `photos.resident_add` (+ resident read). A row the login can read but not act on has no button.
- **Filing clears the row** (derived view, nothing stored); a file held while Drive is disconnected is not listed (view branch, 0577).
- **No Home count**, per Lutan. `records_awaiting_document_counts` is untouched for the hub.
- **Found, not fixed:** the blood-test and resident-photo buttons open the resident's page, not a dedicated attach screen: no such per-record
  screen exists. The bills list file (not this stream's) gained one link.
