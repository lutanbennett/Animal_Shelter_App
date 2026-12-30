# #mrhub t4: the stock-and-buying hub

`/stock-buying`, under Place and things. No drawing was agreed for this hub (t1 drew two others), so it takes the layout of
those: figures, the day's jobs, then one section per part. Choices made here:

| Part | Source page | Asks |
|---|---|---|
| Running low | the medicines-and-food hub's figures | `stock.medications` / `stock.diets` read |
| Last count, per kind, and how many were never counted | `/stocktake` | `stock.count` |
| Latest five deliveries | `/deliveries` | `stock.delivery` |
| What to buy, by supplier | `/management/purchasing`, at the period and lead time it opens on | `stock.purchasing` |
| Stock between counts, Units, Stocktaking (links) | those pages | `stock.usage`; `reference.types` edit; Admin only |

- **One set of figures.** Purchasing's reads and sum moved to `src/lib/management/purchasing-load.ts`; the medicines-and-food
  hub's "needs naming" rule moved to `stock-attention.ts`. Both hubs and the Purchasing page call the same code.
- **The hub opens if any one part does**, including a login holding only the Units link (as `/medicines-food` does for diets).
- **Units, Stocktaking and Stock between counts lose their subject-hub tile** for a login that opens this hub
  (`replacedBy`). Stocktake, Deliveries and Purchasing keep theirs: they are daily jobs.
- **No migration.** Nothing on the page needed a new figure.
- Not shown: the Stock between counts figures themselves (used against plan); the hub links to them.
