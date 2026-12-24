/**
 * The report explorer's allowlist and its URL shape (#xprpt t2). Mirrors docs/decisions/2026-12-24-report-explorer-schema.md:
 * the database refuses any name not listed here (22023), and a subject whose card is not held (42501). The card per subject is
 * the one the function asks, so the picker and the function cannot disagree. Layout only: the function is the security.
 */
export const SUBJECTS = {
  expenses: { activity: "reports.expenses", metrics: ["total", "count", "vat"], dimensions: ["kind", "parent_kind", "supplier"] },
  residents: { activity: "resident.record", metrics: ["arrivals", "adoptions", "deaths"], dimensions: ["species", "sex", "size"] },
  clinic_visits: { activity: "medical.visits", metrics: ["visits"], dimensions: ["status", "doctor", "species"] },
} as const;

export type Subject = keyof typeof SUBJECTS;
export const SUBJECT_KEYS = Object.keys(SUBJECTS) as Subject[];
export const GRAINS = ["day", "week", "month", "year"] as const;
export type Grain = (typeof GRAINS)[number];
export const CHART_TYPES = ["bar", "line", "area", "donut", "table"] as const;
export type ChartType = (typeof CHART_TYPES)[number];

export type ExplorerState = {
  subject: Subject;
  metric: string;
  dimension: string; // "none" | "time" | a subject dimension
  grain: Grain;
  chart: ChartType;
  from: string;
  to: string;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const pick = <T extends string>(v: string | string[] | undefined, allowed: readonly T[]): T | undefined => {
  const s = Array.isArray(v) ? v[0] : v;
  return allowed.find((a) => a === s);
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Reads the address. Anything not on the allowlist falls back to the first subject the login may read, never to a name in SQL. */
export function parseExplorer(sp: Record<string, string | string[] | undefined>, allowed: readonly Subject[], today: string): ExplorerState | null {
  const subject = pick(sp.subject, allowed) ?? allowed[0];
  if (!subject) return null;
  const def = SUBJECTS[subject];
  const metric = pick(sp.metric, def.metrics as readonly string[]) ?? def.metrics[0];
  const dimension = pick(sp.dimension, ["none", "time", ...def.dimensions] as string[]) ?? "time";
  const grain = pick(sp.grain, GRAINS) ?? "month";
  const chart = pick(sp.chart, CHART_TYPES) ?? "bar";
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const f = one(sp.from);
  const t = one(sp.to);
  const from = f && ISO.test(f) ? f : yearStart;
  const to = t && ISO.test(t) ? t : today;
  return { subject, metric, dimension, grain, chart, from, to };
}

export function explorerQuery(s: ExplorerState): string {
  return new URLSearchParams({ subject: s.subject, metric: s.metric, dimension: s.dimension, grain: s.grain, chart: s.chart, from: s.from, to: s.to }).toString();
}

export type ExplorerTotals = {
  buckets: { bucket: string; value: number; count: number }[];
  total: number;
  row_count: number;
  left_out: { reason: string; count: number }[];
};
