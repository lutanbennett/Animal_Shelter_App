/**
 * #dhlth t8: reader for public.product_admin_shelter_figures (0672, 0673). Counts and keys only. Pure and client-safe.
 * Keys and meanings are in the migration's header. A weekly figure carries the Monday its week starts on.
 */
export type ShelterFigures = { counts: Record<string, number>; weeks: Record<string, { week: string; n: number }[]> };

export function figuresFrom(rows: { shelter_id: string; figure: string; week: string | null; n: number }[] | null | undefined): Map<string, ShelterFigures> {
  const by = new Map<string, ShelterFigures>();
  for (const r of rows ?? []) {
    if (!r || typeof r.shelter_id !== "string" || typeof r.figure !== "string" || typeof r.n !== "number" || !Number.isFinite(r.n)) continue;
    const f = by.get(r.shelter_id) ?? { counts: {}, weeks: {} };
    if (r.week) (f.weeks[r.figure] ??= []).push({ week: r.week, n: r.n });
    else f.counts[r.figure] = r.n;
    by.set(r.shelter_id, f);
  }
  for (const f of by.values()) for (const list of Object.values(f.weeks)) list.sort((a, b) => a.week.localeCompare(b.week));
  return by;
}
