import { addDaysIso } from "../format.ts";

/**
 * Management → Health schedule: the grouping rules, kept out of the page so
 * they can be tested. Lutan, 2026-12-06: a resident taken in within the last
 * 14 days is not counted overdue yet, even if never tested or never
 * vaccinated. The views know nothing of the arrival date, so it is applied
 * here from residents.intake_date.
 */

export const GRACE_DAYS = 14;
export const UPCOMING_WINDOWS = [7, 14, 30, 60] as const;
export const DEFAULT_WINDOW = 30;

export function parseWindow(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return (UPCOMING_WINDOWS as readonly number[]).includes(n) ? n : DEFAULT_WINDOW;
}

/** Taken in within the last GRACE_DAYS days (today counts), by shelter date. */
export function isNewArrival(intakeDate: string | null | undefined, today: string): boolean {
  return !!intakeDate && intakeDate > addDaysIso(today, -GRACE_DAYS) && intakeDate <= today;
}

export type DueRow = {
  residentId: string;
  name: string;
  /** What is due: "Blood test" or the vaccine's name. */
  what: string;
  kind: "blood" | "vaccine";
  last: string | null;
  next: string | null;
  isOverdue: boolean;
  never: boolean;
  hasInterval: boolean;
  intakeDate: string | null;
};

export type Groups = {
  overdue: DueRow[];
  newArrivals: DueRow[];
  upcoming: DueRow[];
  noInterval: DueRow[];
};

const byNext = (a: DueRow, b: DueRow) =>
  (a.next ?? "").localeCompare(b.next ?? "") || a.name.localeCompare(b.name) || a.what.localeCompare(b.what);

/**
 * Overdue first (never done, then oldest due date). A new arrival who would
 * be overdue is shown in their own group, not hidden. A type with no
 * interval that has been given is neither overdue nor due: it is a settings
 * gap, so it is listed apart (a never-given one is overdue by the rule).
 */
export function groupRows(rows: DueRow[], today: string, windowDays: number): Groups {
  const horizon = addDaysIso(today, windowDays);
  const g: Groups = { overdue: [], newArrivals: [], upcoming: [], noInterval: [] };
  for (const r of rows) {
    if (r.isOverdue) (isNewArrival(r.intakeDate, today) ? g.newArrivals : g.overdue).push(r);
    else if (!r.hasInterval) g.noInterval.push(r);
    else if (r.next && r.next <= horizon) g.upcoming.push(r);
  }
  const overdueOrder = (a: DueRow, b: DueRow) => Number(b.never) - Number(a.never) || byNext(a, b);
  g.overdue.sort(overdueOrder);
  g.newArrivals.sort(overdueOrder);
  g.upcoming.sort(byNext);
  g.noInterval.sort(byNext);
  return g;
}
