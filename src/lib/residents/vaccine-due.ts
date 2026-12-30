/**
 * #onebx t8: the rules of the `vaccination_due` view (0600), worked out here. The view reads `immunization_types` itself,
 * which only `reference.types` opens (0155), so a login holding the vaccination records' card alone gets no rows from it.
 * The list instead reads `picker_immunization_types`, which that card does open. Keep in step with the view.
 */
export type VaccineType = { id: string; is_mandatory: boolean; interval_months: number | null };
export type Dose = { resident_id: string; immunization_type_id: string; date_administered: string };

/** As Postgres adds months to a date: the 31st lands on the month's last day. */
export function plusMonths(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

/** One row per resident and vaccine that is mandatory or has been given. */
export function vaccineRows(residents: string[], types: VaccineType[], doses: Dose[], today: string) {
  const last = new Map<string, string>();
  for (const d of doses) {
    const key = `${d.resident_id}|${d.immunization_type_id}`;
    if (d.date_administered > (last.get(key) ?? "")) last.set(key, d.date_administered);
  }
  return residents.flatMap((resident_id) =>
    types.flatMap((t) => {
      const given = last.get(`${resident_id}|${t.id}`);
      if (!given && !t.is_mandatory) return [];
      const next_due_date = given && t.interval_months != null ? plusMonths(given, t.interval_months) : null;
      return [{ resident_id, next_due_date, is_overdue: !given || (next_due_date !== null && next_due_date < today) }];
    }),
  );
}
