# Report explorer: deliveries as the fifth subject (#xprpt t5)

Lutan chose the subject on 2026-12-24 (deliveries and stock). Migration `0628` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0624).

**The approved list for `deliveries`** (one row per `stock_receipts` line):
- Card asked first: `stock.delivery` (read), 42501 naming it. It is what the Deliveries page and `stock_receipts`' select policy ask. No new card.
- Metric: `receipts` (a count of lines received). **Cost and quantity are left out on purpose:** cost is money, which the explorer gates with `reports.expenses`, so offering it would need a second card per metric; quantity adds up across different units (tablets plus kilograms), which means nothing. Either can follow as its own step.
- Dimensions and filter fields: `supplier` (the supplier's name, `(no supplier)` if none), `line_type` (Medication / Diet / Typed line), `item` (medication, diet or typed description).
- Bucketed on `stock_receipts.received_at`, as a Bangkok date. Anything else raises 22023.
- Drawer rows link to `/deliveries` (a line may have no invoice header, so there is no per-row page), shown only to a login holding `stock.delivery`, which the subject already requires.

Proof: `supabase/harness/report_explorer_deliveries.sql` (rolled back; proves nothing about anon).
#xprpt t5 stays open ("more subjects, one at a time").
