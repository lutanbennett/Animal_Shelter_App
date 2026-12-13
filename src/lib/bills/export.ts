import { toCsv } from "@/lib/csv";

/**
 * The bills spreadsheet, shared by Expenses and the two filed-bill lists so the files have one shape
 * (docs/decisions/2026-12-12-bills-export.md). English headers, plain numbers and ISO dates, so Excel
 * types them and a pivot works.
 *
 * `amount` is what adds up to the total on screen. A bill the screen leaves out of its total (date only a
 * year, or unreadable) goes in `notInTotal`, so summing the Amount column still matches the page.
 */
export type BillLine = {
  date: string;
  datePrecision: "day" | "month" | "year" | "unreadable";
  parentType: string;
  type: string;
  source: string;
  coversMonth: string;
  bills: number;
  amount: number | null;
  notInTotal: number | null;
  note: string;
  /** Expenses only (#bdsln step 7): empty when the bill names no supplier. */
  supplier?: string;
  vat?: number | null;
};

const HEADER = ["Date", "Date known to", "Parent type", "Type", "Recorded as", "Covers month", "Bills", "Amount (THB)", "Amount not in the total (THB)", "Note"];

const money = (n: number | null) => (n === null ? "" : n.toFixed(2));

/** `withSupplier` adds the Supplier and VAT columns at the end, so the columns before them keep their places. */
export function billsCsv(lines: BillLine[], { withSupplier = false } = {}): string {
  return toCsv([
    withSupplier ? [...HEADER, "Supplier", "VAT (THB)"] : HEADER,
    ...lines.map((l) => [
      l.date,
      l.datePrecision,
      l.parentType,
      l.type,
      l.source,
      l.coversMonth,
      String(l.bills),
      money(l.amount),
      money(l.notInTotal),
      l.note,
      ...(withSupplier ? [l.supplier ?? "", money(l.vat ?? null)] : []),
    ]),
  ]);
}

export function csvResponse(csv: string, filename: string): Response {
  // The BOM is what makes Excel read the file as UTF-8, so a Thai note survives a double-click.
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

const PAGE = 1000;

/** Every row, a page at a time: the API returns at most 1000, and a short file looks complete. A failed read throws. */
export async function allRows<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await read(out.length, out.length + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}
