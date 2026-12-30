import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import type { Locale } from "@/lib/i18n/locales";
import { formatDate } from "@/lib/format";
import type { forecastWindows } from "@/lib/management/forecast-window";
import { STOCK_RATE_DAYS, readStock, stockFiguresOf } from "@/lib/management/stock";
import { effectiveCost, inPurchaseUnit, pricePerPurchaseUnit } from "@/lib/units";
import { loadConversions, loadDeliveryCosts } from "@/lib/units-server";
import { loadReceipts } from "@/lib/management/receipts-server";
import { receivedSinceCount } from "@/lib/management/purchasing";
import type { DietStockRow } from "@/app/management/diets/DietStockCards";

type DietTypeQueryRow = {
  id: string;
  name: string;
  labels: Labels;
  unit: string;
  is_standard: boolean;
  cost_per_unit: number | string;
  stock_on_hand: number | string | null;
  stock_counted_at: string | null;
  reorder_lead_days: number | null;
  safety_stock: number | string | null;
  sort_order: number | null;
};

type ForecastRow = {
  diet_type_id: string;
  diet_count: number;
  resident_count: number;
  quantity: number | string | null;
  cost: number | string | null;
};

/** The figures of Management → Diet stock, also read by the medicines-and-food hub, so the two cannot disagree. */
export async function loadDietStock(
  supabase: Awaited<ReturnType<typeof createClient>>,
  locale: Locale,
  windows: ReturnType<typeof forecastWindows>,
) {
  const [typesResult, ...forecastResults] = await Promise.all([
    supabase
      .from("diet_types")
      .select(
        "id, name, labels, unit, cost_per_unit, stock_on_hand, stock_counted_at, reorder_lead_days, safety_stock, sort_order",
      )
      // The cupboard order (0161), as the stocktake sheet walks it; name breaks a tie.
      .order("sort_order", { nullsFirst: false })
      .order("name")
      .returns<DietTypeQueryRow[]>(),
    ...windows.map(async (window) => {
      const { data, error } = await supabase.rpc("diet_forecast", {
        p_from: window.from,
        p_to: window.to,
      });
      return { data: (data ?? null) as ForecastRow[] | null, error };
    }),
  ]);

  const forecasts = forecastResults.map(
    (result) => new Map((result.data ?? []).map((row) => [row.diet_type_id, row])),
  );

  // Days-of-stock reads the fixed 30-day column, never a custom window,
  // so it means the same thing whatever the picker shows.
  const rateWindow = windows.findIndex((window) => window.days === STOCK_RATE_DAYS);

  const conversions = await loadConversions(supabase, "diet");
  const deliveryCosts = await loadDeliveryCosts(supabase, "diet");
  // A unit's English is its key; what the page shows is the reader's language (0166).
  const shownUnit = <T extends { unit: string }>(itemId: string, x: T | null): T | null =>
    x && { ...x, unit: labelOr(conversions.data[itemId]?.find((c) => c.unit === x.unit)?.labels, "unit", locale, x.unit) };
  // Deliveries since each count are part of the cupboard now (stock.ts), so
  // days-of-stock agrees with Management → Purchasing.
  const receipts = await loadReceipts(supabase, "diet");
  const receivedSince = receivedSinceCount(
    receipts.data,
    new Map((typesResult.data ?? []).map((row) => [row.id, row.stock_counted_at])),
  );

  const dietTypes: DietStockRow[] = (typesResult.data ?? []).map((type) => {
    // The price actually paid on the latest priced delivery wins; the typed price is the fallback (0199).
    // diet_forecast prices at the typed figure in SQL, so the baht are worked out here from its quantity.
    const delivery = deliveryCosts[type.id];
    const price = effectiveCost(Number(type.cost_per_unit), delivery?.costPerBase);
    const forecast = forecasts.map((byType) => {
      const row = byType.get(type.id);
      const quantity = Number(row?.quantity ?? 0);
      return {
        residents: row?.resident_count ?? 0,
        quantity,
        cost: price.fromDelivery ? quantity * (price.value ?? 0) : Number(row?.cost ?? 0),
      };
    });
    const stock = stockFiguresOf(type);
    return {
      id: type.id,
      name: labelOr(type.labels, "name", locale, type.name),
      is_standard: false,
      unit: type.unit,
      cost_per_unit: Number(type.cost_per_unit),
      shownCost: price.value ?? 0,
      costFromDelivery: price.fromDelivery && delivery ? formatDate(delivery.receivedAt, locale) : null,
      forecast,
      stock,
      stockReading: readStock(
        stock,
        forecast[rateWindow]?.quantity ?? 0,
        undefined,
        receivedSince.get(type.id) ?? 0,
      ),
      purchaseUnit: shownUnit(type.id, inPurchaseUnit(stock.stock_on_hand, conversions.data[type.id] ?? [])),
      safetyStock: type.safety_stock == null ? null : Number(type.safety_stock),
      unitOptions: (conversions.data[type.id] ?? []).map((c) => c.unit),
      unitOptionLabels: Object.fromEntries(
        (conversions.data[type.id] ?? []).map((c) => [c.unit, labelOr(c.labels, "unit", locale, c.unit)]),
      ),
      packPrice: shownUnit(type.id, pricePerPurchaseUnit(price.value, conversions.data[type.id] ?? [])),
    };
  });

  return { dietTypes, typesResult, forecastResults, conversions, receipts };
}
