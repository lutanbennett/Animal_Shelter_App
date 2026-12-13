# Receiving stock writes no money (#bdsln step 4)

2026-12-13. Migrations `0530` and `0531`, proven by `supabase/harness/0530_bill_receiving_harness.sql` on dev.

- **One door: `receive_invoice()`.** A card with `delivery_id`, typed prices in `prefill`; a `bills.all` login with a total has it
  finalised in the same call. It asks `stock.delivery`, because receiving is the activity the button asks.
- **A receiver with no Bills or Record a receipt card may add the photo to their own delivery card** and do nothing else with
  the queue. `may_see_bill_card()`, `bill_card_open()` and the `bill_inbox` arm of `bill_owner_can()` say so.
- **A later item joins the bill only while it is the receiver's own and unchanged.** Otherwise the stock is recorded and the
  screen says the bill was left alone. A login cannot write lines, so this is inside the function.
- **Prices over the total never save.** The card waits (or the bill stands) and the screen says so.
- **A delivery all given away, with no total typed, is a bill of 0** (0 is free, blank is not priced).
- **Old rows stay where they are.** `stock_deliveries.amount` and `stock_receipts.cost` written before this are still what the
  expense report counts; nothing writes them now, and `receive_invoice()` refuses a delivery that has them, so no purchase can
  be counted from both places. No backfill. Step 9 counts what is left on production.
- **Latest cost is the standing bill line, else the old cost.** A voided bill prices nothing.
- **Per-size prices are no longer kept.** A delivery of two sizes is one bill line, so Purchasing learns a size's price only
  from a delivery of one size.
- **`bill_lines.stock_receipt_id` is now `on delete set null`**, so a delivery typed wrong can still be deleted.
- **`stock_delivery_totals` stays** for old deliveries; step 9 drops it.
