# Bills list date filter (#bslow t3)

A month bill (bill_date null, bill_period = first of month) shows when its month overlaps the from/to range; a year bill when its year overlaps. Rule: `bill_period >= first of from's month/year` and `bill_period <= to` (`src/lib/bills/date-range.ts`, tested).
Undated bills: chose an **"Also show bills with no date" tick** (`undated=1` in the address) over a "No date" filter value, because the person searching a range still wants the dated hits and the undated ones in one list; it does nothing unless a date is set. The CSV export does not share these filters, so nothing changed there.
