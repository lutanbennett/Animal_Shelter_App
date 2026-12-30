# #mrhub t2: how the medicines-and-food hub was built

Builds the shape in `2026-12-30-mrhub-shape.md`. Choices it did not settle:

- **Address `/medicines-food`**, with `/medicines-food/medicine/<id>` and `/medicines-food/food/<id>`.
- **One set of figures.** The stock pages' loading moved to `src/lib/management/medication-stock-load.ts` and
  `diet-stock-load.ts`; the old pages and the hub call the same code, and the item page reuses the stock cards, price panel
  and medicine settings table with their own gates.
- **The old pages are kept.** Vaccine stock, cupboard order and the price panels live on them. They lose their subject-hub
  tile for a login that opens the new hub (`replacedBy`); home cards still open them, and each links to the hub.
- **Needs attention** (`src/lib/management/reorder.ts`): "runs out soon" is 7 days or fewer with use forecast; "below the
  reorder point" is within the reorder lead time or under the safety stock. Nothing is flagged with Stocktaking off.
- **The hub also opens on `diets.settings` alone**, because the Diets (recipes) button is one of its parts.
- **Unpriced or unreadable prices count as ฿0** in the 30-day figure, as the card's own page shows "Not priced yet".
