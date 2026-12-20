/**
 * #dhlth t3/t4: the geometry and the spoken sentence of the waiting graph. Pure and client-safe, so the console card and the status tile
 * draw from the same numbers. A missing day is a break in the line, never a zero (docs/decisions/2026-12-20-shelter-health-counts.md, section 8).
 */
import { trend, type DailyTotal } from "./counts.ts";

export type GraphModel = {
  /** Runs of consecutive days: each run is one polyline. A run of one point is drawn as a dot. */
  runs: { x: number; y: number }[][];
  /** Every point, for the dots and the last-point mark. */
  dots: { x: number; y: number; total: number; day: string }[];
  /** Calendar days from the first point to the last, inclusive. 0 when there are no points. */
  span: number;
  first: DailyTotal | null;
  last: DailyTotal | null;
  direction: "up" | "down" | "flat" | null;
  pct: number | null;
  enough: boolean;
};

const DAY = 86_400_000;
const dayNum = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY);

export function graphModel(points: DailyTotal[], width = 120, height = 36, pad = 3): GraphModel {
  const pts = [...points].sort((a, b) => a.day.localeCompare(b.day));
  const t = trend(pts);
  if (pts.length === 0) return { runs: [], dots: [], span: 0, first: null, last: null, direction: null, pct: null, enough: false };
  const d0 = dayNum(pts[0].day);
  const span = dayNum(pts[pts.length - 1].day) - d0 + 1;
  const max = Math.max(...pts.map((p) => p.total), 1);
  const min = Math.min(...pts.map((p) => p.total), 0);
  const range = max - min || 1;
  const xOf = (d: string) => (span <= 1 ? width / 2 : pad + ((dayNum(d) - d0) / (span - 1)) * (width - 2 * pad));
  const yOf = (v: number) => height - pad - ((v - min) / range) * (height - 2 * pad);
  const dots = pts.map((p) => ({ x: xOf(p.day), y: yOf(p.total), total: p.total, day: p.day }));
  const runs: { x: number; y: number }[][] = [];
  let prev = -Infinity;
  pts.forEach((p, i) => {
    const n = dayNum(p.day);
    if (n - prev !== 1) runs.push([]);
    runs[runs.length - 1].push({ x: dots[i].x, y: dots[i].y });
    prev = n;
  });
  return { runs, dots, span, first: pts[0], last: pts[pts.length - 1], direction: t.direction, pct: t.pct, enough: pts.length >= 2 };
}

export const ARROWS = { up: "▲", down: "▼", flat: "▬" } as const;

/** "+12.5%" / "-3%" / "0%": always a sign for a change, and one decimal only when it is there. */
export function pctText(pct: number): string {
  const v = Math.abs(pct) % 1 === 0 ? String(Math.abs(pct)) : Math.abs(pct).toFixed(1);
  return `${pct > 0 ? "+" : pct < 0 ? "-" : ""}${v}%`;
}
