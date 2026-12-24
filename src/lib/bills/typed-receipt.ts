import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { UNIT, packUnit, readPackText } from "@/lib/bills/pack-reading.mjs";

/** Base units one pack of `size unit` is worth in an item counted in `itemUnit`; null when the two are not the same family. */
export function packFactor(size: number, unit: string, itemUnit: string): number | null {
  const from = (UNIT as Record<string, [string, number]>)[unit.toLowerCase()];
  const to = (UNIT as Record<string, [string, number]>)[String(itemUnit ?? "").trim().toLowerCase()];
  if (!from || !to || from[0] !== to[0]) return null;
  return (size * from[1]) / to[1];
}

/**
 * #bagcs t3: the accepted suggestion. The same rows the Deliveries screen writes (a header, then one diet receipt whose `entered`
 * keeps the pack size), made when a person tapped the suggestion and named the item. The quantity is re-read from the description
 * here, so what is stored is what the line says. Returns the receipt id, or null when nothing can be made (the line then saves as an
 * ordinary bill line, as it always did) and the ids to remove again should the bill fail.
 */
export async function makeTypedReceipt(supabase: SupabaseClient, description: string, itemId: string, supplierId: string): Promise<{ receiptId: string; deliveryId: string } | null> {
  const pack = readPackText(description);
  if (!pack || !itemId) return null;
  const { data: item } = await supabase.from("stock_diet_types").select("id, unit").eq("id", itemId).maybeSingle<{ id: string; unit: string }>();
  if (!item) return null;
  const each = packFactor(pack.size, pack.unit, item.unit);
  if (each == null) return null;
  const { data: header, error: hErr } = await supabase.from("stock_deliveries").insert({ supplier_id: supplierId || null }).select("id").single<{ id: string }>();
  if (hErr || !header) return null;
  const { data: receipt, error: rErr } = await supabase
    .from("stock_receipts")
    .insert({
      item_kind: "diet_type",
      diet_type_id: itemId,
      quantity: Math.round(pack.count * each * 1000) / 1000,
      entered: [{ quantity: pack.count, unit: packUnit(pack.size, pack.unit), factor: each }],
      delivery_id: header.id,
      supplier_id: supplierId || null,
    })
    .select("id")
    .single<{ id: string }>();
  if (rErr || !receipt) {
    await supabase.from("stock_deliveries").delete().eq("id", header.id);
    return null;
  }
  return { receiptId: receipt.id, deliveryId: header.id };
}
