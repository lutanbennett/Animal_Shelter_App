# Stock and blood-work names move into the learned-names tables (#lrnnm t6)

**Step zero.** Before this change nothing in the app could add a stock name or an animal name by hand, and the bills loader read only the private `alias,ingredient` file (`--ingredients`). `0602` already holds both tables; no migration was needed.

- **Stock aliases** go in `stock_item_names` (`item_kind = diet_type`): the "ingredients" the bills loader resolves are `diet_types` rows. A medication target is available in the table but not offered yet.
- **Blood-work confirmed aliases** are animal names ("Jaja on Siri reports = R-0xxx"), so they go in `resident_names`; `scripts/load-visit-docs.mjs` already reads that table first (t4). The lab-mark aliases (`LAB_ALIASES`, CBC, PCR) are test-type names, not animals or stock, so no table of the 0602 pair holds them: they stay in code. Moving them would need a new table (schema).
- **One confirmed press at a time:** the Remembered names page (`/management/suppliers/remembered-names`) gains a Stock names tab and an add form on both it and the Animal names tab: type the printed name, pick the ingredient or animal, press Remember. Saved as `typed`; a name already held is treated as done.
- **Cards:** animals ask `resident.record` (no level) (what the insert policy asks); stock asks `stock.delivery` or `stock.purchasing` at edit; the forms and Forget buttons are drawn only then. The Stock tab shows for a login that may read either.
- **Loader:** `scripts/load-bills.mjs` reads `stock_item_names` first and `mergeConfirmedAliases` lets the file fill only the aliases the table lacks (table wins on the same tidied alias). The file stays as fallback.
- **Nothing bulk-loads:** the file is private and not read by the app; its rows reach the table only through this form.

**For the planner to file:** retire the alias file once the table holds its rows; a medication option on the stock form; a table for lab-mark aliases if wanted (needs a migration).
