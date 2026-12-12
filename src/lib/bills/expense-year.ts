import { todayIso } from "@/lib/format";

/** The year Expenses shows for a `?year=` value. The page and its download both ask here, so the file is the year on screen. */
export function expenseYear(value: unknown): number {
  const thisYear = Number(todayIso().slice(0, 4));
  const asked = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(asked) && asked >= 2000 && asked <= thisYear + 1 ? asked : thisYear;
}
