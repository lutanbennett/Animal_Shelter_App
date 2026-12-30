# One list layout: search box, Advanced filters bar, list (#onebx t10, t11)

`src/components/FoldedBar.tsx` is the one folded bar.

- `FoldedBar` is controlled: label, icon, badge, open. Residents' **Actions** bar uses it and follows the ticks.
- `AdvancedFilters` wraps it with its own state, closed on every device. Residents and All bills use it.
- Folded contents stay in the page, so fields inside are still submitted with their form. All bills wraps the bar in
  its form; Residents keeps the form around the search box and ties the enclosure select to it with `form=`, so
  the bar is outside anything re-keyed by a filter change and stays open when a chip inside it is pressed.
- The badge counts what is inside the bar. The search box is in sight, so what is typed in it does not count.
- All bills' All / queue / no-invoice pills are filters, so they moved into the bar and are counted. Awaiting
  documents and Download stay outside it.
- `#onebx` t4 (a sentence box on Residents) goes in the search form; the "Showing" chips go between the bar and the list.

The bar no longer opens by itself on a laptop or when a saved address has a filter on: the badge says so
(Lutan, 2026-12-30: "starts closed on every device").

## Added the same day (t10 reworded, t12)

- `FilterTags` draws what is narrowing either list, under the Advanced filters bar. All bills' queue and no-invoice
  pills are tags too.
- All bills' Actions bar holds Download, Awaiting documents and Add a bill; all sit on a page that asks `bills.all`.
- The filters are read and applied by `src/lib/bills/list-filters.ts`, used by the list and by
  `/bills/export?list=bills`, so the two cannot disagree. Voided bills are still left out of the file.
