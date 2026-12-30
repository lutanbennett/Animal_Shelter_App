# #mrhub t7: System status as a hub (the shape t2 to t6 can copy)

1. **One summary line at the top.** "Nothing needs attention", or "N things need attention" with each named and linked to its
   place on the page. Amber and red count, grey (not in use) does not. A check that cannot be read is red, so the line never
   says all is well about something it did not see. Information that is not a fault (usage, assistant misses) is left out.
2. **A card per area with its own page**, directly under it: state, one live figure, then the link. A card is drawn by
   `canOpen` of the page it links to, so it cannot disagree with that page's guard. These are still the only links to those
   pages from here (#onelk).
3. **Detail below**, the sections the page already had, with `id`s for the summary to jump to.
4. **One read per figure, shared.** The states the page works out itself live in `checks.ts`, wrapped in React `cache`, so
   the summary and the tile cannot disagree and nothing is asked twice. Counts are head counts, never the list.

The "missing files" line moved off the Drive space tile onto the Drive links card, so the figure is shown once.
No card was invented: the page stays Admin only.
