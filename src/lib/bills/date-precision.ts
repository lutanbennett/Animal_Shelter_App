/**
 * How precisely a bill's date is known (0511, docs/decisions/2026-12-09-bill-date-precision.md). `bill_date` holds a day ONLY when
 * the precision is "day"; a month or year keeps the first of that month / 1 January in `bill_period`; "none" keeps neither.
 * Nothing here ever invents a day. The database check constraint refuses any other combination.
 */
export const DATE_PRECISIONS = ["day", "month", "year", "none"] as const;
export type DatePrecision = (typeof DATE_PRECISIONS)[number];

/** The three columns a bill row carries for its date. Send ALL THREE on every insert: the column defaults say "day". */
export type BillDateColumns = { bill_date: string | null; bill_period: string | null; date_precision: DatePrecision };

export function isPrecision(v: unknown): v is DatePrecision {
  return typeof v === "string" && (DATE_PRECISIONS as readonly string[]).includes(v);
}

import { formatDate, formatMonth } from "@/lib/format";
import type { Locale } from "@/lib/i18n/locales";

/** The date a bill's file name carries (google/drive-names.ts): as precise as the bill's own, never more. */
export function billNameDate(c: BillDateColumns): { date: string | null; precision: "day" | "month" | "year" | "unknown" } {
  return { date: c.bill_date ?? c.bill_period, precision: c.date_precision === "none" ? "unknown" : c.date_precision };
}

/** "2026-11-03" as a real calendar day, or null. */
function realDay(raw: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? raw : null;
}

/**
 * What the person typed, as the three columns, or null when what they gave is not usable for that precision.
 * `value` is "YYYY-MM-DD" for day, "YYYY-MM" for month, "YYYY" for year, and ignored for none.
 */
export function dateColumns(precision: DatePrecision, value: string): BillDateColumns | null {
  const v = value.trim();
  if (precision === "none") return { bill_date: null, bill_period: null, date_precision: "none" };
  if (precision === "day") {
    const day = realDay(v);
    return day ? { bill_date: day, bill_period: null, date_precision: "day" } : null;
  }
  if (precision === "month") {
    const m = /^(\d{4})-(\d{2})$/.exec(v);
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return null;
    return { bill_date: null, bill_period: `${m[1]}-${m[2]}-01`, date_precision: "month" };
  }
  const y = /^(\d{4})$/.exec(v);
  return y ? { bill_date: null, bill_period: `${y[1]}-01-01`, date_precision: "year" } : null;
}

/** The import's date cell. Returns the columns, and a note to keep when the text cannot be held (a day and month with no year). */
export type ImportedDate = { columns: BillDateColumns; note: string | null };

export function importDate(raw: string): ImportedDate | null {
  const v = raw.trim();
  if (!v) return null; // blank is a mistake, not "unreadable": say so with the word
  if (/^(unreadable|not legible|none)$/i.test(v)) return { columns: dateColumns("none", "")!, note: null };
  const day = dateColumns("day", v);
  if (day) return { columns: day, note: null };
  // 06/2024 (as the shelter's history writes it) and 2024-06
  const mm = /^(\d{1,2})[/-](\d{4})$/.exec(v);
  if (mm) return withNote(dateColumns("month", `${mm[2]}-${mm[1].padStart(2, "0")}`), null);
  const ym = /^\d{4}-\d{2}$/.test(v);
  if (ym) return withNote(dateColumns("month", v), null);
  if (/^\d{4}$/.test(v)) return withNote(dateColumns("year", v), null);
  // 24/11: a day and a month and no year. It cannot be held as a date, so it is filed as "none" with its text kept.
  const dm = /^(\d{1,2})\/(\d{1,2})$/.exec(v);
  if (dm && Number(dm[1]) >= 1 && Number(dm[1]) <= 31 && Number(dm[2]) >= 1 && Number(dm[2]) <= 12) {
    return { columns: dateColumns("none", "")!, note: `Date on the receipt: ${v} (no year)` };
  }
  return null;
}

function withNote(c: BillDateColumns | null, note: string | null): ImportedDate | null {
  return c ? { columns: c, note } : null;
}

/**
 * The three columns for a bill typed in a form. A blank DAY still means today (the form's long-standing default, so a bill
 * filed in a hurry is dated the day it was filed); a blank month or year is refused rather than guessed, and "none" needs no value.
 * Returns null when the value is not usable for the precision chosen.
 */
export function formDateColumns(precision: DatePrecision | undefined, value: string, today: string): BillDateColumns | null {
  const p = precision ?? "day";
  if (p === "day" && !value.trim()) return dateColumns("day", today);
  return dateColumns(p, value);
}

/** How a bill's date reads on screen: the day, "June 2024", "2024", or the words for "not readable". Never a day it does not have. */
export function billDateText(
  row: { bill_date: string | null; bill_period?: string | null; date_precision?: string | null },
  locale: Locale,
  unreadable: string,
): string {
  if (row.bill_date) return formatDate(row.bill_date, locale);
  if (row.bill_period && row.date_precision === "month") return formatMonth(row.bill_period, locale, true);
  if (row.bill_period && row.date_precision === "year") return row.bill_period.slice(0, 4);
  return unreadable;
}

/**
 * Where a bill's photo is filed in Drive, under Bills/: by the BILL'S OWN date, never the upload date (#bldat).
 * A day or a month gives [yyyy, yyyy-mm]; a year only gives [yyyy]; unreadable gives ["Undated"]. Nothing invents a day or a month.
 */
export function billFolderPath(c: BillDateColumns): string[] {
  if (c.date_precision === "day" && c.bill_date) return [c.bill_date.slice(0, 4), c.bill_date.slice(0, 7)];
  if (c.date_precision === "month" && c.bill_period) return [c.bill_period.slice(0, 4), c.bill_period.slice(0, 7)];
  if (c.date_precision === "year" && c.bill_period) return [c.bill_period.slice(0, 4)];
  return ["Undated"];
}

/** The day to write on the attachment row (date_taken): only a known day. A month, a year or nothing is stored as null, never a made-up day. */
export function billAttachmentDate(c: BillDateColumns): string | null {
  return c.date_precision === "day" ? c.bill_date : null;
}

/**
 * The bill's date as posted with a photo: `billDate` ("YYYY-MM-DD", "YYYY-MM" or "YYYY") and `datePrecision`.
 * Neither sent = today, as a bill photographed the day it arrived always was. Returns null when what was sent is unusable.
 */
export function postedBillDate(billDate: unknown, precision: unknown, today: string): BillDateColumns | null {
  const p = precision == null || precision === "" ? undefined : precision;
  if (p !== undefined && !isPrecision(p)) return null;
  const v = typeof billDate === "string" ? billDate : "";
  if (p === undefined && !v.trim()) return dateColumns("day", today);
  if (p === undefined) {
    // No precision named: infer it from the shape of the value.
    const inferred = /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? "day" : /^\d{4}-\d{2}$/.test(v.trim()) ? "month" : /^\d{4}$/.test(v.trim()) ? "year" : null;
    return inferred ? dateColumns(inferred, v) : null;
  }
  return dateColumns(p, v);
}

/** What BillDateField is given back for a row: YYYY-MM-DD, YYYY-MM or YYYY by precision, "" when unreadable. */
export function dateInputValue(row: { bill_date: string | null; bill_period?: string | null; date_precision?: string | null }): string {
  if (row.date_precision === "day" || (!row.date_precision && row.bill_date)) return row.bill_date ?? "";
  if (row.date_precision === "month") return (row.bill_period ?? "").slice(0, 7);
  if (row.date_precision === "year") return (row.bill_period ?? "").slice(0, 4);
  return "";
}
