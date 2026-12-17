/**
 * The prescription exception report (#rxcap t7). Nothing links a prescription to a bill or a
 * delivery by id, so the match is a rule, written on the page as well:
 * docs/decisions/2026-12-17-prescription-exception-matching.md.
 *
 * A prescription's matching period runs from MATCH_DAYS before its start to MATCH_DAYS after its
 * end (or after today, while it runs). Medicine counts as arrived when the SAME medicine was
 * received in that period. A bill naming the animal but not the medicine is shown, never counted.
 */

export const MATCH_DAYS = 30;
/** How far back a finished course, or a bill, is still worth chasing. */
export const LOOKBACK_DAYS = 90;

export type Rx = {
  id: string;
  resident_id: string;
  medication_id: string;
  start_date: string;
  end_date: string | null;
  owner_supplied: boolean;
};

export type Arrival = { medication_id: string; date: string };

export type MedicineLine = {
  id: string;
  bill_id: string;
  /** Null when the line names no medicine. */
  medication_id: string | null;
  resident_id: string | null;
  description: string | null;
  amount: number | null;
  /** The bill's day, or the first of its month or year. Null when the bill carries none. */
  date: string | null;
  supplier: string | null;
};

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export function inPeriod(rx: Pick<Rx, "start_date" | "end_date">, date: string, today: string): boolean {
  const end = rx.end_date ?? today;
  return date >= addDays(rx.start_date, -MATCH_DAYS) && date <= addDays(end, MATCH_DAYS);
}

/** Started by today, and still running or started within LOOKBACK_DAYS. */
export function worthChasing(rx: Pick<Rx, "start_date" | "end_date">, today: string): boolean {
  if (rx.start_date > today) return false;
  return !rx.end_date || rx.end_date >= today || rx.start_date >= addDays(today, -LOOKBACK_DAYS);
}

/**
 * Section one. Owner-supplied courses are never listed. `animalBills` are bill lines naming the
 * same animal in the period: shown beside the course, because they do not say which medicine.
 * Courses with no such bill come first (a missing bill matters most), then the newest.
 */
export function prescriptionsWithoutStock<T extends Rx>(
  prescriptions: T[],
  arrivals: Arrival[],
  animalBills: { resident_id: string; date: string; bill_id: string }[],
  today: string,
): { rx: T; animalBillDates: string[] }[] {
  return prescriptions
    .filter((rx) => !rx.owner_supplied && worthChasing(rx, today))
    .filter((rx) => !arrivals.some((a) => a.medication_id === rx.medication_id && inPeriod(rx, a.date, today)))
    .map((rx) => ({
      rx,
      animalBillDates: [
        ...new Set(
          animalBills.filter((b) => b.resident_id === rx.resident_id && inPeriod(rx, b.date, today)).map((b) => b.date),
        ),
      ].sort(),
    }))
    .sort(
      (a, b) =>
        Number(a.animalBillDates.length > 0) - Number(b.animalBillDates.length > 0) ||
        b.rx.start_date.localeCompare(a.rx.start_date),
    );
}

/**
 * Section two: medicine lines of the last LOOKBACK_DAYS that no course of that medicine covers.
 * An owner-supplied course covers nothing: the shelter did not buy it. A line naming no medicine,
 * or a bill with no date, cannot be matched and is listed as such.
 */
export function billLinesWithoutPrescription(
  lines: MedicineLine[],
  prescriptions: Rx[],
  today: string,
): MedicineLine[] {
  const since = addDays(today, -LOOKBACK_DAYS);
  return lines
    .filter((l) => l.date === null || l.date >= since)
    .filter(
      (l) =>
        !l.medication_id ||
        !l.date ||
        !prescriptions.some(
          (rx) => !rx.owner_supplied && rx.medication_id === l.medication_id && inPeriod(rx, l.date as string, today),
        ),
    )
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}
