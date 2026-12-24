# The assistant answers the average cost of a food (#bagcs t2)

**2026-12-24.** "What is the average cost of a 20 kg bag of Lucky Dog?" is answered by the app, not the model. The model (or the
keyword parser) only recognises it and fills `{ item, packKg, months }`; `answerCost` (`src/app/assistant/lookups.ts`) reads the rows and
`averageCost` (`src/lib/assistant/cost.ts`) does the sum. No migration.

- **The sum.** One delivery = one stock receipt; its money is the sum of the bill lines pointing at it (`bill_lines.stock_receipt_id`),
  which is the amount actually paid, so already after any discount (#bagcs t1 keeps the discount out of the line). Per pack = paid / packs
  for deliveries whose `entered` is one pack size; per kilo = paid / base units over every priced delivery (g or kg only; other units give
  no per-kilo figure). A delivery with no `entered`, or several sizes on one price, is counted, left out of the per-pack figure, and the
  answer says how many. Voided bills and bills marked duplicate are left out. Default period twelve months by `received_at`.
- **The item** is matched to `diet_types.name` (every word contained). Two or more matches ask which; none says so. Medicines are not
  covered, and `diet_types` has no alias column, so there is no alias matching.
- **The card, and why it is three activities, not one.** The brief asked for `reports.expenses` alone. But `bill_lines` is readable only
  to `bills.all` (0526) and `stock_receipts` only to `stock.delivery` or `stock.purchasing` (0143), and the sum runs in the login's own
  client, so a login with `reports.expenses` alone would get empty reads and a false "nothing bought". The answer therefore asks all of
  `reports.expenses` (read), `bills.all` and (`stock.delivery` or `stock.purchasing`), and a login without them gets the ordinary
  refusal; the tool is also withheld from the model unless `reports.expenses` is held (`needs`). **Follow-up for the planner:** one SQL
  function asking `reports.expenses` alone, like `expense_report()` (0583), would let the expenses card be enough. It needs a migration,
  which this batch's slot did not allow.
- **Not done, from t2's detail, for the planner:** show the before-discount price beside the paid one (not stored); share a whole-bill
  Discount line (0543) across its goods lines (a discount that is its own line is not netted into the goods lines here); answer a mixed
  line ("cat/dog food") as a mix.
- **Dev has no model.** The stand-in (`dev-assistant-model.mjs`) only reads weights, so the driven proof ran through the keyword parser,
  which reads this sentence. It proves the server answer, the card check and the figures, **not** that a real model recognises real
  sentences.
