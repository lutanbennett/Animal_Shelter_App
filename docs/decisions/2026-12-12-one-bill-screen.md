# One bill screen (#bdsln step 2)

2026-12-12. `/bills/list` replaces general and utility entry; migration `0528`.

- **The inbox files general and utility cards into `bills` too**, or a filed card would vanish from every list. A login
  cannot delete a bill, so if the photos fail to move the bill stands and the card stays.
- **Correcting goes through `save_bill()`**, which replaces the lines. Meter readings hang off a line, so the app notes the old
  readings, writes them against the new lines and removes any that were cleared. Not one transaction with the bill.
- **Naming a supplier is part of Change**, with a reason: a login may only update the void and correction columns.
- **The utilities page is a read-only report** (month by month, units per meter) over the lines.
- **`bill_animal_picker()`** gives a `bills.all` login animal names only; the Bills card does not open the resident record.
- **The spreadsheet import is no longer linked.** It still writes the old tables (step 8).

## Unused or partial until later steps

- `general_bills` and `utility_bills` keep their rows (the expense report reads them) but no screen lists them.
- The importer and load scripts write them (step 8). The inbox still matches to deliveries, visits and jobs (steps 3 to 6).
- `bills.general` and `bills.utilities` still gate the inbox's two filing buttons (step 9 retires them).
- The bill's branch (`supplier_location_id`) has no box; it is filled from an account and kept on correction.
- The list shows the newest 100 bills; the Excel file holds all of them.
