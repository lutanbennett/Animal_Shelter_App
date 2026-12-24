# A typed bill offers the quantity read from its description (#bagcs t3)

**Landing, settled by reading the code:** a bill line has no quantity column (Lutan's decision), and the form had no way to make a
delivery: `stock_receipt_id` was only ever carried from a delivery card. A receipt needs a stock item, which a description cannot name
(the loader's alias file is private data). So the suggestion is a select beside the description, "Add 7 x 20 kg to stock as", listing the
stock diet items whose unit is the same family (weight or volume); left on "Not now" nothing is stored and saving never depends on it.

- **One door:** on save, `src/lib/bills/typed-receipt.ts` writes what the Deliveries screen writes: a `stock_deliveries` header, then one
  `stock_receipts` diet row whose `entered` is `[{quantity, unit: "pack (20 kg)", factor}]`, and the line's `stock_receipt_id` points to it.
  The assistant's average-cost answer reads exactly that path. The count is re-read from the description on the server, so what is stored
  is what the line says; editing the description clears the choice. No migration.
- **Shared reading:** `src/lib/bills/pack-reading.mjs` holds the unit table, the pack label and `readPackText`. The loader imports the
  table and label from it (the loader's own price-checking parse is unchanged: it needs prices and the alias map, the form has neither).
- **Card-gated:** drawn only when the login holds `stock.delivery` (the activity the Deliveries action asks); the server asks it again.
- **Found, not fixed:** nothing stops a person delivering the same goods on the Deliveries screen and accepting the suggestion (task
  detail warned of double counting). Also a bill that fails validation after the receipt is made but before save_bill leaves the delivery
  in the few later early returns (only the save_bill failure removes it).
