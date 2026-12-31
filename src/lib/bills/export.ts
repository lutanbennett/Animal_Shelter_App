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
  /** Expenses only (#bphfl t9): whether the bill has a payment slip. Null or absent where it cannot say (a vet visit, a totals row). */
  paymentSlip?: boolean | null;
  /** The number printed on the supplier’s paper (#invfu t2). Empty or absent when the bill has none. */
  invoiceNumber?: string | null;
};

const HEADER = ["Date", "Date known to", "Parent type", "Type", "Recorded as", "Covers month", "Bills", "Amount (THB)", "Amount not in the total (THB)", "Note"];

const money = (n: number | null) => (n === null ? "" : n.toFixed(2));

/** `withSupplier`, `withSlip`, `links` and `withInvoice` (receipt links, the tax pack) add columns at the end, so the columns before them keep their places. */
export function billsCsv(lines: BillLine[], { withSupplier = false, withSlip = false, withInvoice = false, links }: { withSupplier?: boolean; withSlip?: boolean; withInvoice?: boolean; links?: (line: BillLine) => string } = {}): string {
  return toCsv([
    [...HEADER, ...(withSupplier ? ["Supplier", "VAT (THB)"] : []), ...(withSlip ? ["Payment slip"] : []), ...(links ? ["Receipt links"] : []), ...(withInvoice ? ["Invoice number"] : [])],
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
      ...(withSlip ? [l.paymentSlip == null ? "" : l.paymentSlip ? "yes" : "no"] : []),
      ...(links ? [links(l)] : []),
      // Exactly as stored: 00123 stays 00123 in the file (a spreadsheet may drop the zeros on opening).
      ...(withInvoice ? [l.invoiceNumber ?? ""] : []),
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

/** allRows, but a failed read comes back as { data: null, error } like a single call, for a page that shows the failure rather than throwing. */
export async function allRowsResult<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<{ data: T[] | null; error: { message: string } | null }> {
  try {
    return { data: await allRows<T>(read), error: null };
  } catch (e) {
    // eslint-disable-next-line local/no-raw-error-message -- wrapped as an error object; whoever shows it words it with dbErrorText()
    return { data: null, error: { message: e instanceof Error ? e.message : String(e) } };
  }
}
