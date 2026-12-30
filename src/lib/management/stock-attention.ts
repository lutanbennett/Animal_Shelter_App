import { receivedSinceCount } from "@/lib/management/purchasing";
import { attentionFor, type Attention } from "@/lib/management/reorder";
import type { loadDietStock } from "@/lib/management/diet-stock-load";
import type { loadMedicationStock } from "@/lib/management/medication-stock-load";

/**
 * Which medicines and foods need naming (runs out soon, or below the reorder point), from the stock pages' loaders. The
 * medicines-and-food hub and the stock-and-buying hub both call this. Nothing is named for an area with Stocktaking off.
 */
export function stockAttention(
  meds: Awaited<ReturnType<typeof loadMedicationStock>> | null,
  foods: Awaited<ReturnType<typeof loadDietStock>> | null,
  switches: { medical: boolean; food: boolean },
  rateWindow: number,
) {
  const medicines = new Map<string, Exclude<Attention, null>>();
  const food = new Map<string, Exclude<Attention, null>>();
  if (meds && switches.medical) {
    const received = receivedSinceCount(meds.receipts.data, new Map((meds.medicationsResult.data ?? []).map((r) => [r.id, r.stock_counted_at])));
    for (const x of meds.medications) {
      const a = attentionFor(x.stock, x.stockReading, x.safetyStock, x.forecast[rateWindow]?.quantity ?? 0, received.get(x.id) ?? 0);
      if (a) medicines.set(x.id, a);
    }
  }
  if (foods && switches.food) {
    const received = receivedSinceCount(foods.receipts.data, new Map((foods.typesResult.data ?? []).map((r) => [r.id, r.stock_counted_at])));
    for (const x of foods.dietTypes) {
      const a = attentionFor(x.stock, x.stockReading, x.safetyStock, x.forecast[rateWindow]?.quantity ?? 0, received.get(x.id) ?? 0);
      if (a) food.set(x.id, a);
    }
  }
  return { medicines, food };
}
