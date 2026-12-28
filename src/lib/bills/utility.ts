/**
 * A utility bill is filed against the month it covers. The database keeps the FIRST of that month (utility_bills.covers_month,
 * 0305), so what a person picks as a month ("2026-10") is turned into "2026-10-01" here, whatever the screen showed.
 * Pure and client-safe.
 */
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2026-10" (a month input) or "2026-10-17" (any day in it) becomes "2026-10-01"; anything else is null. */
export function coversMonthDate(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  const m = MONTH.exec(v.slice(0, 7));
  if (!m || (v.length !== 7 && !/^\d{4}-\d{2}-\d{2}$/.test(v))) return null;
  return `${m[1]}-${m[2]}-01`;
}

/** The month input's value for a stored covers_month ("2026-10-01" gives "2026-10"). */
export function monthInputValue(date: string | null | undefined): string {
  return date && /^\d{4}-\d{2}/.test(date) ? date.slice(0, 7) : "";
}

/**
 * The date a meter reading is filed under (#mtred): the LAST day of the month its bill line covers, so a bill paid in a later month
 * does not move the reading there. With no covered month, the first fallback that has a value.
 */
export function readingDate(coversMonth: string | null | undefined, ...fallbacks: (string | null | undefined)[]): string | null {
  const first = coversMonthDate(coversMonth);
  if (first) {
    const [y, m] = first.split("-").map(Number);
    return `${first.slice(0, 8)}${new Date(Date.UTC(y, m, 0)).getUTCDate()}`;
  }
  return fallbacks.find((f) => !!f) ?? null;
}

/** An opening date after the date the reading is filed under cannot be stored (0516 meter_readings_period_order), so it is left out. */
export function readingStart(start: string | null | undefined, end: string | null): string | null {
  return start && end && start <= end ? start : null;
}

export type HeldReading = { id: string; period_end: string; voided: boolean };

/**
 * Whether a new reading for one meter may be written, given the readings that meter already holds in the same month (the report shows
 * one a month). Another live bill's reading refuses it: nothing is written over. This bill's own (being corrected) and a voided
 * bill's are replaceable: `replace` is the one already on the same date, to be updated in place.
 */
export function readingClash(end: string, held: HeldReading[], own: string[]): { clash: true } | { clash: false; replace: string | null } {
  const month = held.filter((h) => h.period_end.slice(0, 7) === end.slice(0, 7));
  if (month.some((h) => !h.voided && !own.includes(h.id))) return { clash: true };
  return { clash: false, replace: month.find((h) => h.period_end === end)?.id ?? null };
}
