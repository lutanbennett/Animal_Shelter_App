/**
 * The report explorer's allowlist and its URL shape (#xprpt t2). Mirrors docs/decisions/2026-12-24-report-explorer-schema.md:
 * the database refuses any name not listed here (22023), and a subject whose card is not held (42501). The card per subject is
 * the one the function asks, so the picker and the function cannot disagree. Layout only: the function is the security.
 */
export const SUBJECTS = {
  expenses: { activity: "reports.expenses", metrics: ["total", "count", "vat"], dimensions: ["kind", "parent_kind", "supplier"] },
  residents: { activity: "resident.record", metrics: ["arrivals", "adoptions", "deaths"], dimensions: ["species", "sex", "size"] },
  clinic_visits: { activity: "medical.visits", metrics: ["visits"], dimensions: ["status", "doctor", "species"] },
  deliveries: { activity: "stock.delivery", metrics: ["receipts"], dimensions: ["supplier", "line_type", "item"] },
  donations: { activity: "donation.receipt", metrics: ["gifts", "amount"], dimensions: ["channel", "designation", "appeal"] },
  prescriptions: { activity: "medical.prescriptions", metrics: ["prescriptions"], dimensions: ["medication", "species", "status"] },
  placements: { activity: "resident.record", metrics: ["started", "ended"], dimensions: ["placement_type", "species", "status"] },
  suppliers: { activity: "bills.all", metrics: ["bills", "spend"], dimensions: ["supplier", "bill_type", "vat"] },
  vaccinations: { activity: "medical.immunizations", metrics: ["vaccinations"], dimensions: ["vaccine", "species", "requirement"] },
  utilities: { activity: "bills.all", metrics: ["readings", "units"], dimensions: ["property", "utility", "account"] },
  repayments: { activity: "bills.reimburse", metrics: ["repayments", "repaid"], dimensions: ["payee_type", "status", "bills_covered"] },
  procedures: { activity: "medical.procedures", metrics: ["procedures"], dimensions: ["procedure", "species", "visit"] },
  hospital_stays: { activity: "resident.record", metrics: ["stays", "days"], dimensions: ["species", "sex", "status"] },
  weighings: { activity: "medical.weight", metrics: ["weighings"], dimensions: ["species", "sex", "size"] },
  blood_tests: { activity: "medical.blood_tests", metrics: ["tests"], dimensions: ["panel", "species", "doctor"] },
  maintenance_jobs: { activity: "maintenance.jobs", metrics: ["raised", "completed"], dimensions: ["status", "place", "due"] },
  shop_orders: { activity: "merch.manage", metrics: ["orders", "value"], dimensions: ["status", "region", "payment"] },
  // Public reports name people and places: only these three short codes are ever grouped or listed (0650).
  animal_reports: { activity: "animal_report.manage", metrics: ["reports"], dimensions: ["kind", "species", "status"] },
} as const;

export type Subject = keyof typeof SUBJECTS;
export const SUBJECT_KEYS = Object.keys(SUBJECTS) as Subject[];
/** The label key of a grouping: "kind" means a bill type under expenses but a report kind under animal reports. */
export const dimensionKey = (subject: Subject, d: string) => (subject === "animal_reports" && d === "kind" ? "report_kind" : d);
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
  /** The clicked bucket (a bucket string from explorer_totals), or empty for none. */
  sel: string;
  /** The drawer page, from 1. */
  page: number;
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
  const sel = one(sp.sel) ?? "";
  const pg = Number(one(sp.page));
  const page = Number.isInteger(pg) && pg >= 1 ? Math.min(pg, 100000) : 1;
  return { subject, metric, dimension, grain, chart, from, to, sel: sel.slice(0, 200), page };
}

export function explorerQuery(s: ExplorerState): string {
  const p = new URLSearchParams({ subject: s.subject, metric: s.metric, dimension: s.dimension, grain: s.grain, chart: s.chart, from: s.from, to: s.to });
  if (s.sel) p.set("sel", s.sel);
  if (s.sel && s.page > 1) p.set("page", String(s.page));
  return p.toString();
}

/** The date range a clicked time bucket covers, clamped to the chosen range. Buckets are the period's first day. */
export function bucketRange(sel: string, grain: Grain, from: string, to: string): { from: string; to: string } {
  if (!ISO.test(sel)) return { from, to };
  const end = new Date(sel + "T00:00:00Z");
  if (grain === "week") end.setUTCDate(end.getUTCDate() + 6);
  else if (grain === "month") end.setUTCMonth(end.getUTCMonth() + 1, 0);
  else if (grain === "year") end.setUTCMonth(11, 31);
  const iso = end.toISOString().slice(0, 10);
  return { from: sel > from ? sel : from, to: iso < to ? iso : to };
}

export type ExplorerRow = { row_id: string; link_id: string; date: string; label: string; a: string; b: string; c: string; value: number };
export type ExplorerRows = { total_count: number; limit: number; offset: number; rows: ExplorerRow[] };
export const DRAWER_PAGE = 25;

export type ExplorerTotals = {
  buckets: { bucket: string; value: number; count: number }[];
  total: number;
  row_count: number;
  left_out: { reason: string; count: number }[];
};
