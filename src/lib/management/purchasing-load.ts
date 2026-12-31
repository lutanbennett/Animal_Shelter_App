import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { Locale } from "@/lib/i18n/locales";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { loadConversions } from "@/lib/units-server";
import { loadStocktakingSwitches, switchFor } from "@/lib/management/stocktaking-switches";
import { defaultUnit } from "@/lib/units";
import { loadPricedReceipts, loadReceipts } from "@/lib/management/receipts-server";
import { STOCK_RATE_DAYS } from "@/lib/management/stock";
import {
  groupBySupplier,
  latestSizePrices,
  purchaseRow,
  purchaseWindow,
  receivedSinceCount,
  sizeAlternatives,
  usualSuppliers,
  windowDaysFor,
  type PurchaseRow,
  type ShoppingLine,
  type SizeAlternative,
} from "@/lib/management/purchasing";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** The reads and the sum behind Management → Purchasing, also used by the stock-and-buying hub, so the two cannot disagree. */

export type Kind = "medication" | "diet";

type ItemQueryRow = {
  id: string;
  name: string;
  labels: Labels;
  unit: string;
  stock_on_hand: number | string | null;
  stock_counted_at: string | null;
  reorder_lead_days: number | null;
  safety_stock: number | string | null;
  is_standard?: boolean;
};

type ForecastRow = {
  medication_id?: string;
  diet_type_id?: string;
  quantity: number | string | null;
};

export type PurchaseItem = {
  kind: Kind;
  row: PurchaseRow;
  unitLabel: string;
  isStandard: boolean;
  /** The purchase unit, when the item has one. */
  pack: { unit: string; basePer: number } | null;
  /** The shortfall in every size it is bought in, cheapest first; empty with one size or nothing to buy. */
  others: (SizeAlternative & { label: string })[];
  supplierId: string | null;
  leadDays: number | null;
};

export async function loadPurchasing(
  supabase: Awaited<ReturnType<typeof createClient>>,
  t: Dictionary,
  locale: Locale,
  period: number,
  includeLead: boolean,
) {
  const [switches, medResult, dietResult, vendorsResult] = await Promise.all([
    loadStocktakingSwitches(supabase),
    supabase
      .from("stock_medications")
      .select("id, name, labels, unit:dose_unit, stock_on_hand, stock_counted_at, reorder_lead_days, safety_stock")
      .order("name")
      .returns<ItemQueryRow[]>(),
    supabase
      .from("stock_diet_types")
      .select("id, name, labels, unit, stock_on_hand, stock_counted_at, reorder_lead_days, safety_stock")
      .order("name")
      .returns<ItemQueryRow[]>(),
    // Archived too: an old delivery still names its supplier.
    supabase.from("suppliers").select("id, name").returns<{ id: string; name: string }[]>(),
  ]);
  const meds = medResult.data ?? [];
  const diets = dietResult.data ?? [];

  // One forecast call per distinct window: the 30-day rate "used since the
  // count" is read at, the period, and period + each item's own lead time.
  const windowDays = new Set<number>([STOCK_RATE_DAYS, period]);
  for (const item of [...meds, ...diets]) {
    windowDays.add(windowDaysFor(period, item.reorder_lead_days, includeLead));
  }
  const forecastCalls = [...windowDays].map(async (days) => {
    const w = purchaseWindow(days);
    const [m, d] = await Promise.all([
      supabase.rpc("stock_medication_forecast", { p_from: w.from, p_to: w.to }),
      supabase.rpc("stock_diet_forecast", { p_from: w.from, p_to: w.to }),
    ]);
    return { days, m, d };
  });
  const [forecasts, medReceipts, dietReceipts, medConversions, dietConversions, medPriced, dietPriced] = await Promise.all([
    Promise.all(forecastCalls),
    loadReceipts(supabase, "medication"),
    loadReceipts(supabase, "diet"),
    loadConversions(supabase, "medication"),
    loadConversions(supabase, "diet"),
    loadPricedReceipts(supabase, "medication"),
    loadPricedReceipts(supabase, "diet"),
  ]);

  const usage = (kind: Kind) => {
    const byDays = new Map<number, Map<string, number>>();
    for (const f of forecasts) {
      const res = kind === "medication" ? f.m : f.d;
      byDays.set(
        f.days,
        new Map(
          ((res.data ?? []) as ForecastRow[]).map((r) => [
            (kind === "medication" ? r.medication_id : r.diet_type_id) as string,
            Number(r.quantity ?? 0),
          ]),
        ),
      );
    }
    return (id: string, days: number) => byDays.get(days)?.get(id) ?? 0;
  };

  const forecastError = forecasts.map((f) => f.m.error ?? f.d.error).find(Boolean)?.message ?? null;
  const loadError =
    await dbErrorTextOrNull("management.purchasing-load", medResult.error ?? dietResult.error ?? medReceipts.error ?? dietReceipts.error ?? medPriced.error ?? dietPriced.error ?? medConversions.error ?? dietConversions.error ?? forecastError);

  function build(kind: Kind, rows: ItemQueryRow[]): PurchaseItem[] {
    const receipts = kind === "medication" ? medReceipts.data : dietReceipts.data;
    const conversions = (kind === "medication" ? medConversions : dietConversions).data;
    const used = usage(kind);
    const received = receivedSinceCount(receipts, new Map(rows.map((r) => [r.id, r.stock_counted_at])));
    const suppliers = usualSuppliers(receipts);
    const prices = latestSizePrices((kind === "medication" ? medPriced : dietPriced).data);
    return rows.map((r) => {
      const purchase = defaultUnit(conversions[r.id] ?? [], "purchase");
      const days = windowDaysFor(period, r.reorder_lead_days, includeLead);
      const bought = (conversions[r.id] ?? []).filter((c) => c.isPurchase);
      const row = purchaseRow({
        id: r.id,
        name: labelOr(r.labels, "name", locale, r.name),
        counted: r.stock_on_hand == null ? null : Number(r.stock_on_hand),
        countedAt: r.stock_counted_at,
        usedInRateWindow: used(r.id, STOCK_RATE_DAYS),
        usedInWindow: used(r.id, days),
        windowDays: days,
        receivedSince: received.get(r.id) ?? 0,
        safetyStock: r.safety_stock == null ? null : Number(r.safety_stock),
        packBase: purchase?.basePer ?? null,
        stocktaking: switchFor(switches, kind),
      });
      // The usual size is the main answer above; the others are the same need in the sizes on special.
      const others =
        bought.length > 1 && row.shortfall != null
          ? sizeAlternatives(
              row.shortfall,
              bought.map((c) => ({ unit: c.unit, basePer: c.basePer, pricePerBase: prices.get(r.id)?.get(c.unit) ?? null })),
            )
              .filter((a) => a.unit !== purchase?.unit)
              .map((a) => {
                const c = bought.find((x) => x.unit === a.unit);
                return { ...a, label: c ? labelOr(c.labels, "unit", locale, c.unit) : a.unit };
              })
          : [];
      return {
        others,
        kind,
        unitLabel: kind === "medication" ? doseUnitLabel(t, r.unit) : dietUnitLabel(t, r.unit),
        isStandard: false,
        pack: purchase ? { unit: labelOr(purchase.labels, "unit", locale, purchase.unit), basePer: purchase.basePer } : null,
        supplierId: suppliers.get(r.id) ?? null,
        leadDays: r.reorder_lead_days,
        row,
      };
    });
  }

  const medItems = build("medication", meds);
  // Special diets matter most (Lutan, 2026-09-28): ahead of the standard one.
  const dietItems = build("diet", diets).sort(
    (a, b) => Number(a.isStandard) - Number(b.isStandard) || a.row.name.localeCompare(b.row.name),
  );

  const supplierName = new Map((vendorsResult.data ?? []).map((v) => [v.id, v.name]));
  const toBuy = [...medItems, ...dietItems].filter((i) => (i.row.buy ?? 0) > 0);
  const lines: ShoppingLine[] = toBuy.map((i) => ({
    kind: i.kind,
    name: i.row.name,
    quantity: i.row.packs ?? i.row.buy ?? 0,
    unit: i.row.packs != null && i.pack ? i.pack.unit : i.unitLabel,
    baseQuantity: i.row.buy ?? 0,
    baseUnit: i.unitLabel,
    supplier: i.supplierId ? (supplierName.get(i.supplierId) ?? null) : null,
    notCounted: i.row.state === "notCounted",
  }));
  const groups = groupBySupplier(lines);
  const notCounted = [...medItems, ...dietItems].filter((i) => i.row.state === "notCounted");
  return { switches, loadError, medItems, dietItems, supplierName, toBuy, lines, groups, notCounted };
}
