import { formatCurrency, formatDate, formatMonthYear } from "../format.ts";
import type { Locale } from "../i18n/locales";

/**
 * The project's own costs and what they add up to (#cstrn, 0503). Pure: the public page, the editor and the tests share it.
 * No total is stored anywhere; it is worked out from each rate, its period and its dates, up to the day it is read.
 * Dates are "yyyy-mm-dd" strings, so they compare as text and no timezone can move one.
 */
export type CostRate = { amount: number | null; startsOn: string | null; endsOn: string | null; approximate: boolean };
export type Cost = { id: string; name: string; kind: "one_off" | "recurring"; periodMonths: number | null; currency: string; rates: CostRate[] };

export type CostRow = {
  cost_id: string;
  name: string;
  kind: Cost["kind"];
  period_months: number | null;
  currency: string;
  rate_id: string | null;
  amount: number | string | null;
  starts_on: string | null;
  ends_on: string | null;
  approximate: boolean | null;
};

const byDate = (a: string | null, b: string | null) => (a ?? "9999").localeCompare(b ?? "9999");

/** The view's rows (one per rate) as costs, oldest first; a cost with no known date goes last. */
export function toCosts(rows: CostRow[]): Cost[] {
  const out = new Map<string, Cost>();
  for (const r of rows) {
    const c = out.get(r.cost_id) ?? { id: r.cost_id, name: r.name, kind: r.kind, periodMonths: r.period_months, currency: r.currency, rates: [] };
    if (r.rate_id) c.rates.push({ amount: r.amount === null ? null : Number(r.amount), startsOn: r.starts_on, endsOn: r.ends_on, approximate: !!r.approximate });
    out.set(r.cost_id, c);
  }
  for (const c of out.values()) c.rates.sort((a, b) => byDate(a.startsOn, b.startsOn));
  return [...out.values()].sort((a, b) => byDate(a.rates[0]?.startsOn ?? null, b.rates[0]?.startsOn ?? null) || a.name.localeCompare(b.name));
}

/** `date` plus whole months, held to the end of a shorter month (31 Jan + 1 = 28 Feb). */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

/**
 * What one rate has cost up to `today`, or null when the amount is not known (never zero: zero reads as free).
 * A recurring rate is paid on its start date and every period after it, until its end date. A recurring rate with no start date
 * has been paid at least once (it is on the list because it was bought), so it counts exactly once.
 */
export function rateSpent(cost: Pick<Cost, "kind" | "periodMonths">, rate: CostRate, today: string): number | null {
  if (rate.amount === null) return null;
  if (!rate.startsOn) return rate.amount;
  if (rate.startsOn > today) return 0;
  if (cost.kind === "one_off") return rate.amount;
  const until = rate.endsOn && rate.endsOn < today ? rate.endsOn : today;
  const period = cost.periodMonths ?? 1;
  let payments = 0;
  while (addMonths(rate.startsOn, payments * period) <= until) payments++;
  return payments * rate.amount;
}

/** A recurring sum resting on a date nobody gave, or on one marked approximate, is not good to the last unit. */
const unsure = (cost: Cost, rate: CostRate) => rate.amount !== null && (rate.approximate || (cost.kind === "recurring" && !rate.startsOn));

export type Spent = { amount: number; approximate: boolean };

export function costSpent(cost: Cost, today: string): Spent | null {
  const parts = cost.rates.map((r) => rateSpent(cost, r, today)).filter((n): n is number => n !== null);
  if (!parts.length) return null;
  return { amount: parts.reduce((a, b) => a + b, 0), approximate: cost.rates.some((r) => unsure(cost, r)) };
}

/** The total per currency; different currencies are never added together. */
export function totalSpent(costs: Cost[], today: string): ({ currency: string } & Spent)[] {
  const out = new Map<string, Spent>();
  for (const c of costs) {
    const s = costSpent(c, today);
    if (!s) continue;
    const t = out.get(c.currency) ?? { amount: 0, approximate: false };
    out.set(c.currency, { amount: t.amount + s.amount, approximate: t.approximate || s.approximate });
  }
  return [...out].map(([currency, s]) => ({ currency, ...s }));
}

/** Money as the page prints it. An approximate sum of a thousand or more is rounded to the nearest hundred. */
export function formatMoney(amount: number, currency: string, locale: Locale, approximate = false): string {
  return formatCurrency(approximate && amount >= 1000 ? Math.round(amount / 100) * 100 : amount, currency, locale);
}

/** A date as the page prints it: an approximate one is a month and a year, never a day. */
export function formatCostDate(date: string, locale: Locale, approximate: boolean): string {
  return approximate ? formatMonthYear(date, locale) : formatDate(date, locale);
}

/** Today where the project is. */
export function costToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export type CostDraftError = "name" | "period" | "amount" | "oneRate" | "dates" | "overlap";

/** The same rules the database holds (0503), said before the press so the message can be a sentence. */
export function costDraftError(c: Pick<Cost, "name" | "kind" | "periodMonths" | "rates">): CostDraftError | null {
  if (!c.name.trim() || c.name.trim().length > 200) return "name";
  if (c.kind === "recurring" && !(Number.isInteger(c.periodMonths) && c.periodMonths! >= 1 && c.periodMonths! <= 120)) return "period";
  if (c.rates.some((r) => r.amount !== null && !(r.amount >= 0 && r.amount < 1e10))) return "amount";
  if (!c.rates.length || (c.kind === "one_off" && c.rates.length > 1)) return "oneRate";
  if (c.rates.some((r) => r.endsOn && (!r.startsOn || r.endsOn < r.startsOn))) return "dates";
  if (c.rates.length > 1) {
    const sorted = [...c.rates].sort((a, b) => byDate(a.startsOn, b.startsOn));
    if (sorted.some((r) => !r.startsOn) || sorted.some((r, i) => i > 0 && (!sorted[i - 1].endsOn || sorted[i - 1].endsOn! >= r.startsOn!))) return "overlap";
  }
  return null;
}
