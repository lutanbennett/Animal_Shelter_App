import type { SupabaseClient } from "@supabase/supabase-js";
import type { PricedReceipt, ReceiptFigure } from "@/lib/management/purchasing";
import type { ItemKind } from "@/lib/units";
import type { MoneyRow } from "@/lib/management/delivery-money";
import { dbErrorText } from "@/lib/db-error-text";

type ReceiptQueryRow = {
  medication_id: string | null;
  diet_type_id: string | null;
  quantity: number | string;
  received_at: string;
  supplier_id: string | null;
};

const PAGE = 1000;

/**
 * Every delivery of one kind (0096), newest first, reduced to what the
 * stock sums need. Paged because PostgREST caps a response at 1000 rows and
 * a delivery list only grows; a silently cut-off list would under-count
 * what has arrived since a count. Quantities are base units (0118).
 */
export async function loadReceipts(
  supabase: SupabaseClient,
  kind: ItemKind,
): Promise<{ data: ReceiptFigure[]; error: string | null }> {
  const data: ReceiptFigure[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data: rows, error } = await supabase
      .from("stock_receipts")
      .select("medication_id, diet_type_id, quantity, received_at, supplier_id")
      .eq("item_kind", kind === "medication" ? "medication" : "diet_type")
      .order("received_at", { ascending: false })
      .range(from, from + PAGE - 1)
      .returns<ReceiptQueryRow[]>();
    if (error) return { data: [], error: await dbErrorText("management.receipts-server", error) };
    for (const row of rows ?? []) {
      const itemId = row.medication_id ?? row.diet_type_id;
      if (!itemId) continue;
      data.push({
        item_id: itemId,
        quantity: Number(row.quantity),
        received_at: row.received_at,
        supplier_id: row.supplier_id,
      });
    }
    if ((rows?.length ?? 0) < PAGE) return { data, error: null };
  }
}

/**
 * The deliveries that say what a SIZE cost (Purchasing offers a shortfall in
 * every size, cheapest first): priced, and written in sizes. Newest first and
 * capped; it only has to reach each size latest priced delivery, and a read
 * that fails costs the ordering by price, never the quantities.
 */
export async function loadPricedReceipts(
  supabase: SupabaseClient,
  kind: ItemKind,
): Promise<{ data: PricedReceipt[]; error: string | null }> {
  const { data: rows, error } = await supabase
    .from("stock_receipts")
    .select("id, delivery_id, medication_id, diet_type_id, quantity, entered, received_at")
    .eq("item_kind", kind === "medication" ? "medication" : "diet_type")
    .not("entered", "is", null)
    .order("received_at", { ascending: false })
    .limit(2000)
    .returns<
      {
        id: string;
        delivery_id: string | null;
        medication_id: string | null;
        diet_type_id: string | null;
        quantity: number | string;
        entered: PricedReceipt["entered"];
        received_at: string;
      }[]
    >();
  if (error) return { data: [], error: await dbErrorText("management.receipts-server", error) };
  // The price is on the bill line. Only an entered bill counts: a card waiting for review prices nothing.
  const billed = new Map<string, number>();
  const unpriced = [...new Set((rows ?? []).flatMap((r) => (r.delivery_id ? [r.delivery_id] : [])))];
  for (let from = 0; unpriced.length > 0; from += PAGE) {
    const { data: money, error: moneyError } = await supabase
      .rpc("delivery_money", { p_deliveries: unpriced })
      .order("receipt_id")
      .range(from, from + PAGE - 1);
    if (moneyError) return { data: [], error: await dbErrorText("management.receipts-server", moneyError) };
    const page = (money ?? []) as MoneyRow[];
    for (const m of page) if (m.state === "billed" && m.price != null) billed.set(m.receipt_id, Number(m.price));
    if (page.length < PAGE) break;
  }
  return {
    data: (rows ?? []).flatMap((r) => {
      const itemId = r.medication_id ?? r.diet_type_id;
      const cost = billed.get(r.id) ?? null;
      return itemId && cost != null && cost > 0
        ? [{ item_id: itemId, received_at: r.received_at, quantity: Number(r.quantity), cost, entered: r.entered }]
        : [];
    }),
    error: null,
  };
}
