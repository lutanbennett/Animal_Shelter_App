import { todayIso } from "@/lib/format";

/** The tax pack's period, in whole months: a bill dated only to a month can be placed in it or not, never half. */
export type TaxPeriod = { fromMonth: string; toMonth: string; from: string; to: string };

const MONTH = /^(20\d{2})-(0[1-9]|1[0-2])$/;

const one = (v: unknown) => String((Array.isArray(v) ? v[0] : v) ?? "");

/** This year up to this month unless both ends are given as YYYY-MM. Given backwards, they are swapped. */
export function taxPeriod(fromValue: unknown, toValue: unknown): TaxPeriod {
  const now = todayIso().slice(0, 7);
  let fromMonth = MONTH.test(one(fromValue)) ? one(fromValue) : `${now.slice(0, 4)}-01`;
  let toMonth = MONTH.test(one(toValue)) ? one(toValue) : now;
  if (fromMonth > toMonth) [fromMonth, toMonth] = [toMonth, fromMonth];
  const [y, m] = toMonth.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { fromMonth, toMonth, from: `${fromMonth}-01`, to: `${toMonth}-${lastDay}` };
}
