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
import type { MedicationStockRow } from "@/app/management/medications/MedicationStockCards";

type MedicationQueryRow = {
  id: string;
  name: string;
  labels: Labels;
  dose_unit: string;
  // numeric(12, 4) since 0161: PostgREST normally hands this back as a JSON
  // number, but ForecastRow below shows it can arrive as a string, so it is
  // normalised once here rather than guessed at on the card.
  cost_per_unit: number | string | null;
  stock_on_hand: number | string | null;
  stock_counted_at: string | null;
  reorder_lead_days: number | null;
  safety_stock: number | string | null;
  label_drive_file_id: string | null;
  sort_order: number | null;
};

type ForecastRow = {
  medication_id: string;
  prescription_count: number;
  resident_count: number;
  dose_count: number;
  quantity: number | string | null;
};

/** The figures of Management → Medication stock, also read by the medicines-and-food hub, so the two cannot disagree. */
export async function loadMedicationStock(
  supabase: Awaited<ReturnType<typeof createClient>>,
  locale: Locale,
  windows: ReturnType<typeof forecastWindows>,
) {
  const [medicationsResult, ...forecastResults] = await Promise.all([
    supabase
      .from("medication")
      .select(
        "id, name, labels, dose_unit, cost_per_unit, stock_on_hand, stock_counted_at, reorder_lead_days, safety_stock, label_drive_file_id, sort_order",
      )
      // The cupboard order (0161), as the stocktake sheet walks it; name breaks a tie.
      .order("sort_order", { nullsFirst: false })
      .order("name")
      .returns<MedicationQueryRow[]>(),
    // Whole doses due in each window, from each prescription's own start
    // date (0044) — a weekly tablet is counted on the days it falls.
    ...windows.map(async (window) => {
      const { data, error } = await supabase.rpc("medication_forecast", {
        p_from: window.from,
        p_to: window.to,
      });
      return { data: (data ?? null) as ForecastRow[] | null, error };
    }),
  ]);

  const forecasts = forecastResults.map(
    (result) => new Map((result.data ?? []).map((row) => [row.medication_id, row])),
  );

  // Days-of-stock reads the fixed 30-day column, never a custom window,
  // so it means the same thing whatever the picker shows.
  const rateWindow = windows.findIndex((window) => window.days === STOCK_RATE_DAYS);

  const conversions = await loadConversions(supabase, "medication");
  const deliveryCosts = await loadDeliveryCosts(supabase, "medication");
  // A unit's English is its key; what the page shows is the reader's language (0166).
  const shownUnit = <T extends { unit: string }>(itemId: string, x: T | null): T | null =>
    x && { ...x, unit: labelOr(conversions.data[itemId]?.find((c) => c.unit === x.unit)?.labels, "unit", locale, x.unit) };
  // Deliveries since each count are part of the cupboard now (stock.ts), so
  // days-of-stock agrees with Management → Purchasing.
  const receipts = await loadReceipts(supabase, "medication");
  const receivedSince = receivedSinceCount(
    receipts.data,
    new Map((medicationsResult.data ?? []).map((row) => [row.id, row.stock_counted_at])),
  );

  const medications: MedicationStockRow[] = (medicationsResult.data ?? []).map((medication) => {
    const forecast = forecasts.map((byMedication) => {
      const row = byMedication.get(medication.id);
      return {
        residents: row?.resident_count ?? 0,
        doses: row?.dose_count ?? 0,
        quantity: Number(row?.quantity ?? 0),
      };
    });
    const stock = stockFiguresOf(medication);
    // Latest priced delivery wins; the typed price is the fallback (0199).
    const delivery = deliveryCosts[medication.id];
    const price = effectiveCost(medication.cost_per_unit == null ? null : Number(medication.cost_per_unit), delivery?.costPerBase);
    return {
      id: medication.id,
      name: labelOr(medication.labels, "name", locale, medication.name),
      dose_unit: medication.dose_unit,
      cost_per_unit: medication.cost_per_unit == null ? null : Number(medication.cost_per_unit),
      shownCost: price.value,
      costFromDelivery: price.fromDelivery && delivery ? formatDate(delivery.receivedAt, locale) : null,
      forecast,
      stock,
      stockReading: readStock(
        stock,
        forecast[rateWindow]?.quantity ?? 0,
        undefined,
        receivedSince.get(medication.id) ?? 0,
      ),
      purchaseUnit: shownUnit(medication.id, inPurchaseUnit(stock.stock_on_hand, conversions.data[medication.id] ?? [])),
      safetyStock: medication.safety_stock == null ? null : Number(medication.safety_stock),
      labelFileId: medication.label_drive_file_id,
      unitOptions: (conversions.data[medication.id] ?? []).map((c) => c.unit),
      unitOptionLabels: Object.fromEntries(
        (conversions.data[medication.id] ?? []).map((c) => [c.unit, labelOr(c.labels, "unit", locale, c.unit)]),
      ),
      packPrice: shownUnit(
        medication.id,
        pricePerPurchaseUnit(price.value, conversions.data[medication.id] ?? []),
      ),
    };
  });

  return { medications, medicationsResult, forecastResults, conversions, receipts };
}
