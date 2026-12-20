/**
 * #dhlth t2: typed readers for the shelter health numbers (migration 0588; spec in docs/decisions/2026-12-20-shelter-health-counts.md).
 * Counts and keys only. A missing day is a GAP (absent), never zero: zero means nothing was waiting. Pure and client-safe.
 */
export type DailyTotal = { day: string; total: number };
export type ShelterHistory = { shelterId: string; points: DailyTotal[] };
export type ShelterCounts = { shelterId: string; byQueue: Record<string, number> };

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Rows of public.product_admin_waiting_history, grouped per shelter, ordered by day. Malformed rows are dropped, never made zero. */
export function historiesFrom(rows: { shelter_id: string; day: string; total: number }[] | null | undefined): ShelterHistory[] {
  const by = new Map<string, DailyTotal[]>();
  for (const r of rows ?? []) {
    if (!r || typeof r.shelter_id !== "string" || !isDay(r.day) || typeof r.total !== "number" || !Number.isFinite(r.total)) continue;
    const list = by.get(r.shelter_id) ?? [];
    list.push({ day: r.day, total: r.total });
    by.set(r.shelter_id, list);
  }
  return [...by].map(([shelterId, points]) => ({ shelterId, points: points.sort((a, b) => a.day.localeCompare(b.day)) }));
}

/** Rows of public.waiting_history (a shelter's own door). */
export function ownHistoryFrom(rows: { day: string; total: number }[] | null | undefined): DailyTotal[] {
  return historiesFrom((rows ?? []).map((r) => ({ shelter_id: "own", day: r?.day, total: r?.total })))[0]?.points ?? [];
}

/** Rows of public.product_admin_waiting_counts, per shelter. overlap.* keys stay as keys: they are never added into anything here. */
export function countsFrom(rows: { shelter_id: string; queue: string; waiting: number }[] | null | undefined): ShelterCounts[] {
  const by = new Map<string, Record<string, number>>();
  for (const r of rows ?? []) {
    if (!r || typeof r.shelter_id !== "string" || typeof r.queue !== "string" || typeof r.waiting !== "number" || !Number.isFinite(r.waiting)) continue;
    const o = by.get(r.shelter_id) ?? {};
    o[r.queue] = r.waiting;
    by.set(r.shelter_id, o);
  }
  return [...by].map(([shelterId, byQueue]) => ({ shelterId, byQueue }));
}

/**
 * Direction and % change over a window of daily points (the card's arrow). Compares the first and last point of the points given
 * (the caller passes up to thirty days). Fewer than two points, or a first value of zero, give no percentage (pct null): never 0 and never infinity.
 * direction: "up" / "down" / "flat" from the raw totals; null with fewer than two points.
 */
export function trend(points: DailyTotal[]): { direction: "up" | "down" | "flat" | null; pct: number | null } {
  if (points.length < 2) return { direction: null, pct: null };
  const first = points[0].total, last = points[points.length - 1].total;
  const direction = last > first ? "up" : last < first ? "down" : "flat";
  return { direction, pct: first === 0 ? null : Math.round(((last - first) / first) * 1000) / 10 };
}
