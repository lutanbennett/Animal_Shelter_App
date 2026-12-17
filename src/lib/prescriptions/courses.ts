/** Running courses of the same medicine, so a new prescription never silently doubles one (#rxcap t5). Pure. */

export type Course = {
  id: string;
  medication_id: string | null;
  start_date: string;
  end_date: string | null;
  dose_quantity: number | null;
};

/**
 * The courses of this medicine whose dates overlap the new one. `replaceable` started before it, so Replace can end
 * each the day before. `blocked` starts on the same day (already recorded) or later, which Replace cannot end.
 */
export function overlappingCourses(
  courses: Course[],
  medicationId: string,
  startDate: string,
  endDate: string | null,
): { replaceable: Course[]; blocked: Course | null } {
  const hits = courses.filter(
    (c) =>
      c.medication_id === medicationId &&
      (c.end_date == null || c.end_date >= startDate) &&
      (!endDate || c.start_date <= endDate),
  );
  return {
    replaceable: hits.filter((c) => c.start_date < startDate),
    blocked: hits.find((c) => c.start_date >= startDate) ?? null,
  };
}

export function dayBefore(isoDay: string): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
