import { chartAnalyte } from "@/lib/blood-values/analytes";
import { rangeFlag, PANEL_ANALYTES } from "./cbc";

/**
 * A resident's saved blood values arranged for the table and chart (#cbcch t5): one column per test date, newest first, one
 * line per value and unit. Pure. Nothing is converted: two units are two lines.
 */

export type TrendValue = {
  blood_test_id: string;
  analyte: string;
  printed_name: string | null;
  value: number | null;
  qualifier: "<" | ">" | null;
  value_text: string | null;
  unit: string | null;
  range_low: number | null;
  range_high: number | null;
  range_text: string | null;
};

export type TrendPoint = TrendValue & { date: string; flag: "low" | "high" | null };

export type TrendLine = {
  key: string;
  analyte: string;
  printed_name: string | null;
  unit: string | null;
  standard: boolean;
  /** By date (YYYY-MM-DD). Two tests on one day give two entries. */
  cells: Record<string, TrendPoint[]>;
  /** The numeric results, oldest first: what the chart draws. */
  points: TrendPoint[];
};

export type Trends = { dates: string[]; standard: TrendLine[]; more: TrendLine[] };

/** Spelling only, so "10^3/µL", "x10³/uL" and "10^3/ul" share a line. */
export function unitKey(unit: string | null): string {
  return (unit ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[µμ]/g, "u")
    .replace(/[\s^*]/g, "")
    .replace(/^[x×]/, "");
}

export function buildTrends(tests: { id: string; date: string }[], values: TrendValue[]): Trends {
  const dateOf = new Map(tests.map((t) => [t.id, t.date.slice(0, 10)]));
  const rows = values
    .filter((v) => dateOf.has(v.blood_test_id))
    .map((v) => ({ ...v, date: dateOf.get(v.blood_test_id)!, flag: rangeFlag(v, v.range_low, v.range_high) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const lines = new Map<string, TrendLine>();
  for (const row of rows) {
    const analyte = chartAnalyte(row.analyte);
    const key = `${analyte}|${unitKey(row.unit)}`;
    let line = lines.get(key);
    if (!line) {
      line = {
        key,
        analyte,
        printed_name: row.printed_name,
        unit: row.unit,
        standard: (PANEL_ANALYTES as string[]).includes(analyte),
        cells: {},
        points: [],
      };
      lines.set(key, line);
    }
    // Rows are oldest first, so the newest report's spelling wins.
    line.printed_name = row.printed_name ?? line.printed_name;
    line.unit = row.unit ?? line.unit;
    (line.cells[row.date] ??= []).push(row);
    if (row.value !== null) line.points.push(row);
  }

  const rank = (l: TrendLine) => (PANEL_ANALYTES as string[]).indexOf(l.analyte);
  const all = [...lines.values()];
  return {
    dates: [...new Set(rows.map((r) => r.date))].reverse(),
    standard: all.filter((l) => l.standard).sort((a, b) => rank(a) - rank(b) || a.key.localeCompare(b.key)),
    more: all.filter((l) => !l.standard).sort((a, b) => a.key.localeCompare(b.key)),
  };
}

/** The range as that report printed it, or null. */
export function rangeText(v: { range_low: number | null; range_high: number | null; range_text: string | null }): string | null {
  if (v.range_text) return v.range_text;
  if (v.range_low !== null && v.range_high !== null) return `${v.range_low} – ${v.range_high}`;
  if (v.range_low !== null) return `≥ ${v.range_low}`;
  return v.range_high !== null ? `≤ ${v.range_high}` : null;
}
