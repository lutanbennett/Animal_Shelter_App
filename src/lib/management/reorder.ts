import { STOCK_RATE_DAYS, expectedStockNow, type StockFigures, type StockReading } from "@/lib/management/stock";

/** An item with this many days of stock left, or fewer, is named as running out soon on the medicines-and-food hub. */
export const SOON_DAYS = 7;

export type Attention = "soon" | "reorder" | null;

/**
 * Whether an item needs naming at the top of the hub: it runs out within SOON_DAYS, or it is within its reorder lead
 * time (readStock) or under its safety stock. Reads the same figures the stock pages show.
 */
export function attentionFor(
  stock: StockFigures,
  reading: StockReading,
  safety: number | null,
  usedInRateWindow: number,
  receivedSince: number,
  now: number = Date.now(),
): Attention {
  if (stock.stock_on_hand == null) return null;
  if (reading.daysLeft != null && reading.daysLeft <= SOON_DAYS && usedInRateWindow > 0) return "soon";
  if (reading.reorder) return "reorder";
  if (safety != null) {
    const { expected } = expectedStockNow(stock.stock_on_hand, stock.stock_counted_at, usedInRateWindow / STOCK_RATE_DAYS, receivedSince, now);
    if (expected < safety) return "reorder";
  }
  return null;
}
