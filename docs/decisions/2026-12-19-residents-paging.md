# The Residents list pages at 50, and every sort orders the whole list (#rsslo)

**Lutan, 2026-12-19, asked directly:** sorting by Zone, Enclosure or Location must put THE WHOLE LIST in order, not only the 50 on screen. Paging at 50 is his preferred shape and he calls it a first step.

## What was built

- `/residents?page=N` reads 50 rows plus one exact count (`listPage`, `src/lib/residents/list-view.ts`). Search, filters, chips and sort are kept across pages; changing any of them drops `page`, so it returns to page 1. A page past the end redirects to the last page.
- **Name, ID and Status** sorts are ranged in the database. `listQuery` now ends every ordering with `resident_id`, a unique last key, so a resident cannot repeat or vanish across two pages.
- **Zone, Enclosure and Location** cannot be ranked by the database (the order is the shelter's own, in `sort_order`). They read only `resident_id, name, enclosure_id, zone_id, zone_name, current_status` for every matching resident, rank them with the existing `sortByPlace`, cut the page, then read those 50 rows in full. No migration.
- **The limit is on the page's own call.** `listQuery` carries no range or limit. The export reads through `listAllRows`, which pages round the API's 1000-row ceiling (`readAllRows`, `src/lib/residents/paging.ts`). Before this the export had that same silent ceiling.
- `src/lib/residents/paging.test.mjs` fails if `listQuery` gains a `.range(`/`.limit(`, if the export stops reading through `listAllRows`, or if the reader returns fewer rows than exist (tested at 0, 49, 51, 1000 and 2345 rows against a fake API that never returns more than 1000).

## What relied on the whole list being in hand

- **Count line** now shows the whole list's count plus "showing 51-100 of N".
- **Ticked rows:** ticks are held in the browser and the table already unticks anything not on screen; on a page change that is now every tick. The existing notice says so ("not on this page any more"). Not kept across pages.
- **Select all** ticks the selectable rows of the page in view.
- **Export:** the page's query string minus `page`; with ticked ids it reads those only. Every match is returned, in the on-screen order.
- **Deceased and hidden-status counts:** head counts already independent of the rows; unchanged.
- **Hub back link (`?list=`):** carries the whole query string, so it returns to the same page.

## Measurement

Dev holds 21 residents, so the row count and timing there say nothing about production. t1 stays open for the production reading (planner): the row count of `resident_list_view` with no filters, and the server time of `/residents`.
