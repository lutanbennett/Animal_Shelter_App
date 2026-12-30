# #mrhub t5: the supplier page is a hub

Built on `/suppliers/<id>` in the facility set-up layout (figures, then sections, each linking to its full list).

| Part | Source page | Asks |
|---|---|---|
| Spent this year and last | `/management/expenses` (`expense_report` + `expense_month_only`) | `reports.expenses` read |
| Bills owed | `/bills/owed` (`bills_owed`) | `bills.reimburse` |
| Latest five deliveries | `/deliveries` | `stock.delivery` |
| Clinic visits (vets only, `is_vet`) | `/clinics/<id>` | `clinics.list` read |

- **The page still opens on `suppliers.directory`.** Unlike the two hubs, this page carries contact details, so a card for one
  figure does not widen who can open it.
- **"Bills owed" means money a person paid and has not had back.** The system records no unpaid supplier invoices, so there is
  no "we owe the supplier" figure; showing one needs a schema change.
- `bills_owed()` returns the supplier's name, not its id; names are unique per shelter, so the match is by name.
- `/deliveries?supplier=<id>` now narrows the recent list, so the hub's "all deliveries" link lands on the right lines.
- Spend covers this year and last, not all time; Expenses is by year.
