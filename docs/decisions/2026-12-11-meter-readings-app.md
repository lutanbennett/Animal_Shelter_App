# Meter readings: app half (#mtred tasks 3 and 4)

Follows `2026-12-10-meter-readings-schema.md`; no disagreement with it.

- **Fields on the utility bill form**: opening, closing, units, unit label, price per unit, all optional. A bill with no reading saves exactly as before. Units is suggested as closing minus opening while it is empty, stays editable, and a mismatch never blocks a save (rollover).
- **Saved with the bill** in `recordUtilityBill` (`bills.utilities`, the activity the action already asked). Reading fields typed with no account chosen are refused with a message, because the table hangs off the account. `period_end` is the bill date, else the month covered; the write is an upsert on `(account_id, period_end)`.
- **The bill is saved first**; if the reading then fails the message says the bill was saved but the reading was not.
- **Report**: a section on `/bills/utilities` (a page that already asks `bills.utilities`), a table of meter down and month across, units as billed with cost per unit under it where the reading is tied to a bill. A month with no reading is a dash, not a zero.
- **Open question, decided: reading with no bill (between bills) is a later item, not this stream.** The bill form covers the monthly path that every bill takes; a second entry screen adds a card-gated control and a place to enter without a bill for a case nobody has asked for yet. The table already allows it, so nothing needs undoing.
- **Not done**: the filing of an inbox card as a utility bill (`fileCardAsUtilityBill`) takes no reading; `0516`'s `-- consumer: none` header is left as is, because an applied migration is never edited; the audit listing of `meter_readings` (`recent-changes.ts`) stays in the not-listed set with its reason updated, since it needs its own en/th labels.
- **Card reads (found, not fixed)**: the report reads `meter_readings`, whose policy allows `bills.utilities` or `bills.sites`; the page asks `bills.utilities`, so a `bills.sites`-only login does not reach it.
