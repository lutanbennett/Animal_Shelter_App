import { isCbcType, rangeFlag } from "./cbc";

// #btcrd: the one chip on the resident hub's Blood tests card. The rules are tried in this order and the first that
// fits wins. Overdue beats the last results, because results that old no longer say anything about the animal now.
export type BloodStatus =
  | { kind: "never" }
  | { kind: "overdue"; dueOn: string | null }
  | { kind: "outOfRange" }
  | { kind: "inRange" };

export type BloodStatusTest = {
  date: string;
  /** The stored type name (not the translated label): the CBC is found the way the CBC form finds it. */
  typeName: string | null;
  values: { value: number | null; qualifier: "<" | ">" | null; range_low: number | null; range_high: number | null }[];
};

/** Postgres date + interval 'n months': the day is kept, clamped to the month's last day. */
export function addMonthsIso(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = total - ny * 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${String(ny).padStart(4, "0")}-${String(nm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/**
 * Null means no chip: a deceased or adopted animal, or a last test in date with no values typed in (never called
 * in range on the strength of nothing).
 */
export function bloodStatus(
  tests: BloodStatusTest[],
  intervalMonths: number,
  today: string,
  opts: { deceased?: boolean; adopted?: boolean } = {},
): BloodStatus | null {
  if (opts.deceased || opts.adopted) return null;
  if (tests.length === 0) return { kind: "never" };
  const cbcDates = tests.filter((t) => t.typeName && isCbcType(t.typeName)).map((t) => t.date).sort();
  if (cbcDates.length === 0) return { kind: "overdue", dueOn: null };
  const dueOn = addMonthsIso(cbcDates[cbcDates.length - 1], intervalMonths);
  if (dueOn < today) return { kind: "overdue", dueOn };
  const latest = tests.map((t) => t.date).sort().at(-1)!;
  const values = tests.filter((t) => t.date === latest).flatMap((t) => t.values);
  if (values.some((v) => rangeFlag(v, v.range_low, v.range_high))) return { kind: "outOfRange" };
  if (values.length === 0) return null;
  return { kind: "inRange" };
}
