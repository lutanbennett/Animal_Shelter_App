import { addDaysIso } from "../format";
import { CASHFLOW_CATEGORIES, buildCashflowMonths, type CashflowRow } from "./cashflow";

/**
 * Forecast against actuals, per complete past month (#9b0vq a).
 *
 * "Forecast" here is what TODAY'S rules say that month should have cost: cashflow_forecast() is asked for the past
 * window (it takes any dates), so nothing stores an old forecast (docs/decisions/2026-12-24-forecast-against-actuals.md).
 * "Actual" is what expense_report() says was billed that month. Pure; the page does the fetching.
 */
export const VS_ACTUAL_MONTHS = 6;

export type ActualLine = { bill_date: string; amount: number | string | null };

export type VsActualMonth = {
  /** First of the month, ISO. */
  month: string;
  /** null = the forecast has no figure for the month at all (nothing the rules count fell in it). */
  forecast: number | null;
  /** null = no bill is dated in the month. */
  actual: number | null;
  /** actual minus forecast; null unless both exist. */
  difference: number | null;
};

/** The complete months before the current one, as a [from, to] day range. */
export function vsActualWindow(today: string, months = VS_ACTUAL_MONTHS): { from: string; to: string } {
  const [y, m] = today.split("-").map(Number);
  const thisMonth = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(Date.UTC(y, m - 1 - months, 1));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(start), to: addDaysIso(iso(thisMonth), -1) };
}

const num = (v: number | string | null | undefined) => {
  const n = typeof v === "string" ? Number(v) : (v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export function forecastVsActual(forecastRows: CashflowRow[], actuals: ActualLine[], win: { from: string; to: string }): VsActualMonth[] {
  const forecastByMonth = new Map<string, number>();
  for (const m of buildCashflowMonths(forecastRows)) {
    const total = CASHFLOW_CATEGORIES.reduce((s, c) => s + m.cells[c].amount, 0);
    forecastByMonth.set(m.month, total);
  }
  const actualByMonth = new Map<string, number>();
  for (const a of actuals) {
    const month = `${a.bill_date.slice(0, 7)}-01`;
    actualByMonth.set(month, (actualByMonth.get(month) ?? 0) + num(a.amount));
  }
  const out: VsActualMonth[] = [];
  for (let d = `${win.from.slice(0, 7)}-01`; d <= win.to; ) {
    const f = forecastByMonth.get(d);
    const a = actualByMonth.get(d);
    // A forecast month that sums to nothing is "left out", not a forecast of zero.
    const forecast = f === undefined || f === 0 ? null : f;
    const actual = a === undefined ? null : a;
    out.push({ month: d, forecast, actual, difference: forecast !== null && actual !== null ? actual - forecast : null });
    const [y, m] = d.split("-").map(Number);
    d = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  }
  return out;
}
