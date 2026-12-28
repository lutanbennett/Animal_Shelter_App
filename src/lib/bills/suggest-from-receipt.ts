import type { SupabaseClient } from "@supabase/supabase-js";
import { allRows } from "@/lib/bills/export";
import { rankReceipts, type PastReceipt, type ReceiptQuery, type SupplierSuggestion } from "@/lib/bills/receipt-likeness";

type TextRow = {
  shelter_id: string;
  attachment_id: string;
  receipt_text: string | null;
  phones: string[];
  shop_names: string[];
  attachments: { owner_id: string };
};
type BillRow = {
  id: string;
  supplier_id: string;
  bill_date: string | null;
  suppliers: { name: string };
  bill_lines: { kind_id: string; amount: number | string | null }[];
};

/**
 * The suppliers a new receipt looks like (#rcsim t2). `supabase` MUST be the caller's own session client, never the service
 * role: row security is what keeps this to the caller's shelter and to bills.all (0649). A login without it gets nothing.
 * Kind ids in the answer are bill_kinds rows; the screen labels them.
 */
export async function suggestFromReceipt(supabase: SupabaseClient, query: ReceiptQuery, opts: { excludeBillIds?: readonly string[] } = {}): Promise<SupplierSuggestion[]> {
  const texts = await allRows<TextRow>((a, b) =>
    supabase
      .from("attachment_texts")
      .select("shelter_id, attachment_id, receipt_text, phones, shop_names, attachments!inner(owner_id)")
      .order("id")
      .range(a, b),
  );
  if (!texts.length) return [];
  const [bills, shelter] = await Promise.all([
    allRows<BillRow>((a, b) =>
      supabase
        .from("bills")
        .select("id, supplier_id, bill_date, suppliers!bills_supplier_fkey!inner(name), bill_lines!bill_lines_bill_fkey(kind_id, amount)")
        .not("supplier_id", "is", null)
        .is("voided_at", null)
        .order("id")
        .range(a, b),
    ),
    supabase.rpc("current_shelter_id"),
  ]);
  if (shelter.error) throw new Error(shelter.error.message);
  const byId = new Map(bills.map((b) => [b.id, b]));
  const past: PastReceipt[] = texts.flatMap((t) => {
    const bill = byId.get(t.attachments.owner_id);
    if (!bill) return [];
    return [
      {
        shelterId: t.shelter_id,
        attachmentId: t.attachment_id,
        billId: bill.id,
        billDate: bill.bill_date,
        supplierId: bill.supplier_id,
        supplierName: bill.suppliers.name,
        text: t.receipt_text,
        phones: t.phones,
        shopNames: t.shop_names,
        lines: bill.bill_lines.map((l) => ({ kindId: l.kind_id, amount: l.amount === null ? null : Number(l.amount) })),
      },
    ];
  });
  return rankReceipts(query, past, { ...opts, shelterId: shelter.data as string });
}
