# All bills has one search box (#onebx t2), 2026-12-29

- **`q` matches** the invoice number, the supplier's name, and on the lines the animal (either name), the category (any language, with its sub-categories) or the description. Capitals are ignored. Addresses saved with `q=` still work.
- **`words=` stays**, under More filters: it narrows to line descriptions alone.
- **Category** (`category=`) matches a line of that kind; a parent such as Utilities takes its children.
- **With a search or words set**, the page reads the matching ids first (lines, then the filtered bills) and then only the 50 rows shown. This avoids an address carrying thousands of ids, and replaces the old 2000-line cap on words. An `or` across bills and lines cannot be written in one PostgREST request, and an RPC would have needed a migration.
- **Restored:** the page had stopped using `billDateRangeFilter` (#bslow t3), so month and year bills dropped out of a date range and "Also show bills with no date" did nothing. On dev the same range gives 618 bills, against 617 day bills; the extra one is a month bill.
