# The bills upload keeps pack count and size, and reads several lots on one line (#bagcs t1)

**2026-12-23.** `deliverySql` now writes `stock_receipts.entered` as `[{quantity, unit, factor}]`, the shape the delivery screen
writes (`src/app/deliveries/actions.ts`, from `resolveDeliveryLines`): quantity = packs, factor = base units per pack, so
`quantity × factor` equals the receipt quantity, which the database already checks (0118). No migration.

- **Unit label.** The screen uses the shelter's own unit name from `item_unit_conversions`; a loader cannot know it, so it writes
  `pack (400 g)`. The size and count are what the average-cost question needs, not the word.
- **Loose weight** ("5.94 kg @88") has no pack, so `entered` stays null, as a base-unit entry does on the screen.
- **Several lots on one line**, e.g. `400 g 6 @35 = 210, 8 @35 = 280, ...; gross 980 less discounts 315`: read only when each lot's own
  `= total` agrees, the lots add up to the stated gross (or the line amount when no gross is stated), and gross less discounts equals the
  amount paid, all to within one baht. Otherwise it stays ambiguous (`figuresDisagree`). Lots are merged into one `entered` line, one
  size per line. The discount is the difference and is not stored; the bill line stays the only money.
- Nothing is compulsory: a line that does not read is a plain bill line, as before.
