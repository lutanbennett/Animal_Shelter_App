/**
 * #bslow t3: the bills list date range. A day bill has bill_date; a month or year bill has bill_date null and bill_period set
 * to the first day of that month or year (migration 0526). A period bill shows when its whole month/year overlaps the range.
 * Returns a PostgREST `or` filter, or "" when no range is set. Dates are validated YYYY-MM-DD before they reach here.
 */
export function billDateRangeFilter(from: string, to: string, includeUndated: boolean): string {
  if (!from && !to) return "";
  const parts: string[] = [];
  const day = [from && `bill_date.gte.${from}`, to && `bill_date.lte.${to}`].filter(Boolean).join(",");
  parts.push(`and(${day})`);
  // A month overlaps when it starts on or before `to` and ends on or after `from`, i.e. its first day is >= the first of from's month.
  const month = ["date_precision.eq.month", from && `bill_period.gte.${from.slice(0, 7)}-01`, to && `bill_period.lte.${to}`].filter(Boolean).join(",");
  const year = ["date_precision.eq.year", from && `bill_period.gte.${from.slice(0, 4)}-01-01`, to && `bill_period.lte.${to}`].filter(Boolean).join(",");
  parts.push(`and(${month})`, `and(${year})`);
  if (includeUndated) parts.push("date_precision.eq.none");
  return parts.join(",");
}
