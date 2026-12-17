import type { SupabaseClient } from "@supabase/supabase-js";
import { allRows } from "@/lib/bills/export";
import { expenseBillLines, type ExpenseBillLine } from "@/lib/bills/expense-lines";
import type { TaxPeriod } from "@/lib/bills/tax-period";
import type { ReceiptContent } from "@/lib/donations/receipt";

/**
 * What the tax pack shows (#00e3u): the period's expense lines with every receipt, the donation receipts issued in the
 * period, and how many bills are waiting to be filed. The page and its downloads both read here. Throws on a failed read.
 */
export type TaxReceipt = {
  id: string;
  number: string;
  issuedOn: string;
  donorName: string;
  /** Baht. 0 is a gift that is all in kind. */
  total: number;
  voided: boolean;
  voidReason: string | null;
};

export type TaxLine = ExpenseBillLine & { receiptFileIds: string[] };

export type TaxPack = { lines: TaxLine[]; receipts: TaxReceipt[]; waiting: number };

const CHUNK = 100;

/** Every receipt photo on each bill, oldest first. Payment slips are not receipts. */
async function billReceipts(supabase: SupabaseClient, billIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (let i = 0; i < billIds.length; i += CHUNK) {
    const rows = await allRows<{ owner_id: string; drive_file_id: string }>((from, to) =>
      supabase
        .from("attachments")
        .select("owner_id, drive_file_id")
        .eq("owner_type", "bill")
        .eq("purpose", "bill")
        .in("owner_id", billIds.slice(i, i + CHUNK))
        .order("uploaded_at")
        .order("id")
        .range(from, to),
    );
    for (const r of rows) out.set(r.owner_id, [...(out.get(r.owner_id) ?? []), r.drive_file_id]);
  }
  return out;
}

async function donationReceipts(supabase: SupabaseClient, period: TaxPeriod): Promise<TaxReceipt[]> {
  const rows = await allRows<{ id: string; number: string; issued_on: string; content: ReceiptContent; voided_at: string | null; void_reason: string | null }>((from, to) =>
    supabase
      .from("donation_receipts")
      .select("id, number, issued_on, content, voided_at, void_reason")
      .gte("issued_on", period.from)
      .lte("issued_on", period.to)
      .order("issued_on")
      .order("number")
      .range(from, to),
  );
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    issuedOn: r.issued_on,
    donorName: r.content.donorName,
    total: Number(r.content.total),
    voided: r.voided_at !== null,
    voidReason: r.void_reason,
  }));
}

export async function loadTaxPack(supabase: SupabaseClient, period: TaxPeriod): Promise<TaxPack> {
  const [lines, receipts, waiting] = await Promise.all([
    expenseBillLines(supabase, {
      from: period.from,
      to: period.to,
      lessFrom: `${period.fromMonth.slice(0, 4)}-01-01`,
      yearLabel: period.fromMonth.slice(0, 4),
    }),
    donationReceipts(supabase, period),
    supabase.rpc("expense_waiting_count"),
  ]);
  if (waiting.error) {
    // The database refusal is a diagnostic, so it goes to the log and not onto the page.
    console.error("[tax-pack] waiting count failed:", waiting.error);
    throw new Error("waiting count");
  }
  const files = await billReceipts(supabase, [...new Set(lines.flatMap((l) => (l.billId ? [l.billId] : [])))]);
  return {
    lines: lines.map((l) => {
      const attached = l.billId ? files.get(l.billId) : undefined;
      return { ...l, receiptFileIds: attached ?? (l.receiptFileId ? [l.receiptFileId] : []) };
    }),
    receipts,
    waiting: typeof waiting.data === "number" ? waiting.data : 0,
  };
}
