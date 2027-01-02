import { StockBuyingLink } from "@/app/stock-buying/HubLink";
import Link from "@/components/Link";
import { allRowsResult } from "@/lib/bills/export";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { Truck } from "lucide-react";
import { requirePermission } from "@/lib/permissions/require";
import { noteShownFiles } from "@/lib/photos/check-once";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { type StocktakeItem, type StocktakeKind } from "@/lib/management/stocktake";
import { CONVERSION_COLUMNS, groupConversions, type ConversionRow, type EnteredLine } from "@/lib/units";
import { StocktakeSheet } from "./StocktakeSheet";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";
import { dbErrorText } from "@/lib/db-error-text";

type StockRow = {
  id: string;
  name: string;
  labels: Labels;
  unit: string;
  // numeric: PostgREST can hand it back as a string.
  stock_on_hand: number | string | null;
  stock_counted_at: string | null;
  /** Medications only (0129); diet_types has the column but nothing reads it. */
  label_drive_file_id?: string | null;
};

/**
 * /stocktake — count every medication and diet in one go, and save once
 * (backlog, "Stocktake page: count everything in one go"). Outside
 * /management because the people who walk the shelves are staff and
 * volunteers (0091); the single stock cell on the Management tables stays
 * management-only.
 *
 * In the cupboard's own order (0161 sort_order, set under "Cupboard order" on
 * Management → Medication stock and → Diet stock), name breaking a tie, so
 * whoever counts walks the shelves once.
 */
export default async function StocktakePage(props: PageProps<"/stocktake">) {
  const { supabase, perms } = await requirePermission("stock.count");

  const { t, locale } = await getT();
  const searchParams = await props.searchParams;
  const switches = await loadStocktakingSwitches(supabase);
  // A switched-off area is not listed (docs/decisions/2026-10-24-stocktaking-switches-app.md).
  const wanted: StocktakeKind = searchParams.tab === "diets" ? "diet" : "medication";
  const initialTab: StocktakeKind =
    wanted === "diet" && !switches.food ? "medication" : wanted === "medication" && !switches.medical ? "diet" : wanted;

  const [medicationResult, dietResult, conversionsResult, lastCountsResult] = await Promise.all([
    switches.medical
      ? supabase
          .from("stock_medications")
          .select("id, name, labels, unit:dose_unit, stock_on_hand, stock_counted_at, label_drive_file_id")
          .order("sort_order", { nullsFirst: false })
          .order("name")
          .returns<StockRow[]>()
      : Promise.resolve({ data: [] as StockRow[], error: null }),
    switches.food
      ? supabase
          .from("stock_diet_types")
          .select("id, name, labels, unit, stock_on_hand, stock_counted_at")
          .order("sort_order", { nullsFirst: false })
          .order("name")
          .returns<StockRow[]>()
      : Promise.resolve({ data: [] as StockRow[], error: null }),
    supabase.from("item_unit_conversions").select(CONVERSION_COLUMNS).returns<ConversionRow[]>(),
    // The latest count of each item, for the sizes it was made in (Same as last time repeats them).
    allRowsResult<{ medication_id: string | null; diet_type_id: string | null; entered: EnteredLine[] | null }>((from, to) =>
      supabase
        .from("stock_counts")
        .select("medication_id, diet_type_id, entered")
        .neq("source", "correction")
        .order("counted_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  ]);
  const conversions = groupConversions(conversionsResult.data ?? []);
  // First row per item is its latest count. A failed read only costs the repeat of the sizes, never the count.
  const lastEntered = new Map<string, EnteredLine[] | null>();
  for (const row of lastCountsResult.data ?? []) {
    const id = row.medication_id ?? row.diet_type_id;
    if (id && !lastEntered.has(id)) lastEntered.set(id, row.entered);
  }

  const toItem =
    (unitLabel: (unit: string) => string) =>
    (row: StockRow): StocktakeItem => ({
      id: row.id,
      name: labelOr(row.labels, "name", locale, row.name),
      unit: unitLabel(row.unit),
      lastCount: row.stock_on_hand == null ? null : Number(row.stock_on_hand),
      lastCountedAt: row.stock_counted_at,
      labelFileId: row.label_drive_file_id ?? null,
      baseUnit: row.unit,
      conversions: conversions[row.id] ?? [],
      lastEntered: lastEntered.get(row.id) ?? null,
    });

  const s = t.stocktake;
  // Check once (#phstd t9): medication label photos are never public, so this asks nothing.
  await noteShownFiles(supabase, (medicationResult.data ?? []).map((r) => r.label_drive_file_id), { neverPublic: true });
  const loadError = medicationResult.error ?? dietResult.error ?? conversionsResult.error;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
        <p className="text-sm text-muted">{s.subtitle}</p>
        <StockBuyingLink perms={perms} t={t} />
        {/* Volunteers count but don't record deliveries (0096). */}
        {can(perms, "stock.delivery") && (
          <Link
            href={initialTab === "diet" ? "/deliveries/new?tab=diets" : "/deliveries/new"}
            className="mt-2 inline-flex min-h-12 items-center gap-2 rounded border border-border bg-surface px-4 text-base font-medium text-foreground hover:bg-surface-hover"
          >
            <Truck aria-hidden="true" className="h-5 w-5" />
            {s.deliveriesLink}
          </Link>
        )}
      </div>

      {loadError && (
        <p className="text-sm text-danger">
          {s.couldntLoad}: {await dbErrorText("stocktake", loadError)}
        </p>
      )}

      {!switches.medical && switches.food && (
        <p className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground">{s.switchedOff.medication}</p>
      )}
      {!switches.food && switches.medical && (
        <p className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground">{s.switchedOff.diet}</p>
      )}
      {!switches.food && !switches.medical && (
        <p className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground">{s.switchedOff.both}</p>
      )}

      <StocktakeSheet
        initialTab={initialTab}
        switches={switches}
        items={{
          medication: (medicationResult.data ?? []).map(toItem((u) => doseUnitLabel(t, u))),
          diet: (dietResult.data ?? []).map(toItem((u) => dietUnitLabel(t, u))),
        }}
      />
    </main>
  );
}
