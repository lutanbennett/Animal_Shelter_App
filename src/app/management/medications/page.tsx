import { MedicinesFoodLink } from "@/app/medicines-food/HubLink";
import { ActionLink } from "@/components/ActionLink";
import { ArrowLeft, ArrowUpDown, ClipboardCheck, ListChecks, Scale, ShoppingCart, Truck } from "lucide-react";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { MedicationStockCards } from "./MedicationStockCards";
import { loadMedicationStock } from "@/lib/management/medication-stock-load";
import { ForecastWindowPicker } from "@/components/ForecastWindowPicker";
import { formatDate } from "@/lib/format";
import { forecastWindows, parseCustomWindow } from "@/lib/management/forecast-window";
import { CupboardOrder } from "@/components/CupboardOrder";
import { UnitsPanel } from "@/components/UnitsPanel";
import { doseUnitLabel } from "@/lib/i18n/enum-labels";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";
import { canEditItemSettings } from "@/lib/permissions/item-settings";
import { moveMedication } from "./actions";
import { VaccineStockSection } from "./VaccineStockSection";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Management → Medication stock: what is in the cupboard, what it costs,
 * when to reorder, the label photo and the forecast. The stock half of the
 * split of 2026-10-08 (docs/decisions/2026-10-07-management-settings-split.md);
 * the medication list itself — names, units, merging, unit conversions — is
 * Settings → Medications (/admin/medications), Admin only.
 */
export default async function MedicationStockPage(props: PageProps<"/management/medications">) {
  const { supabase, perms } = await requirePermission("stock.medications", "read");
  // Read sees the forecast; every control below asks edit, the level its own action asks (actions.ts), and is drawn only then.
  const canEdit = can(perms, "stock.medications", "edit");
  const { t, locale } = await getT();
  const switches = await loadStocktakingSwitches(supabase);
  const searchParams = await props.searchParams;

  // ?view=order: the cupboard order on a screen of its own, one job per
  // screen for the 2IC's phone, with no forecast to load.
  if (searchParams.view === "order" && canEdit) {
    const { data, error } = await supabase
      .from("medication")
      .select("id, name, labels, dose_unit")
      .order("sort_order", { nullsFirst: false })
      .order("name")
      .returns<{ id: string; name: string; labels: Labels; dose_unit: string }[]>();
    const o = t.management.stock.order;
    return (
      <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {o.title}: {t.management.medications.title}
          </h1>
          <p className="text-sm text-muted">{o.intro}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <ActionLink href="/management/medications" label={o.back} icon={ArrowLeft} iconOnlyOnMobile={false} />
          </div>
        </div>
        {error && (
          <p className="text-sm text-danger">
            {t.management.medications.couldntLoad}: {await dbErrorText("management.medications", error)}
          </p>
        )}
        <CupboardOrder
          items={(data ?? []).map((row) => ({
            id: row.id,
            name: labelOr(row.labels, "name", locale, row.name),
            unit: doseUnitLabel(t, row.dose_unit),
          }))}
          move={moveMedication}
        />
      </main>
    );
  }

  // The fixed 7 / 30-day columns, plus a custom From/To window from the
  // picker when the query string carries one.
  const custom = parseCustomWindow(searchParams);
  const windows = forecastWindows(custom && "window" in custom ? custom.window : null);

  const { medications, medicationsResult, forecastResults, conversions, receipts } = await loadMedicationStock(supabase, locale, windows);

  const m = t.management.medications;
  const forecastError = forecastResults.find((r) => r.error)?.error;
  const forecastHeadings = windows.map((window) =>
    window.days != null
      ? m.table.forecastHeading(window.days)
      : t.management.forecastWindow.heading(formatDate(window.from, locale), formatDate(window.to, locale)),
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-8 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{m.title}</h1>
        <p className="text-sm text-muted">{m.subtitle}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <MedicinesFoodLink perms={perms} t={t} />
          {can(perms, "stock.count") && (
            <ActionLink
              href="/stocktake?tab=medications"
              label={t.management.stock.stocktakeLink}
              icon={ClipboardCheck}
              iconOnlyOnMobile={false}
            />
          )}
          {canEdit && (
            <ActionLink
              href="/management/medications?view=order"
              label={t.management.stock.order.link}
              icon={ArrowUpDown}
              iconOnlyOnMobile={false}
            />
          )}
          {can(perms, "stock.usage") && (
            <ActionLink
              href="/management/stock-usage"
              label={t.management.stockUsage.link}
              icon={Scale}
              iconOnlyOnMobile={false}
            />
          )}
          {can(perms, "stock.purchasing") && (
            <ActionLink
              href="/management/purchasing"
              label={t.management.purchasing.link}
              icon={ShoppingCart}
              iconOnlyOnMobile={false}
            />
          )}
          {can(perms, "stock.delivery") && (
            <ActionLink
              href="/deliveries/new"
              label={t.management.stock.deliveriesLink}
              icon={Truck}
              iconOnlyOnMobile={false}
            />
          )}
          {canEditItemSettings(perms, "medication") && (
            <ActionLink
              href="/admin/medications"
              label={m.settingsLink}
              icon={ListChecks}
              iconOnlyOnMobile={false}
            />
          )}
        </div>
      </div>

      {/* No larger-screen notice: Management and the 2IC open this half on a phone (decision 2026-10-07). */}
      <div className="flex flex-col gap-8">
        {medicationsResult.error && (
          <p className="text-sm text-danger">
            {m.couldntLoad}: {await dbErrorText("management.medications", medicationsResult.error)}
          </p>
        )}
        {receipts.error && (
          <p className="text-sm text-danger">
            {t.management.stock.couldntLoadReceipts}: {receipts.error}
          </p>
        )}
        {forecastError && (
          <p className="text-sm text-danger">
            {m.couldntLoadForecast}: {await dbErrorText("management.medications", forecastError)}
          </p>
        )}

        <section className="flex flex-col gap-4">
          <ForecastWindowPicker
            from={custom && "window" in custom ? custom.window.from : ""}
            to={custom && "window" in custom ? custom.window.to : ""}
            invalid={custom != null && "invalid" in custom}
          />
          {!switches.medical && <p className="text-sm text-foreground">{t.management.stock.stocktakingOff}</p>}
          <MedicationStockCards
            medications={medications}
            forecastHeadings={forecastHeadings}
            stocktaking={switches.medical}
            canEdit={canEdit}
          />
          <p className="text-xs text-muted">{m.table.forecastNote}</p>
          <p className="text-xs text-muted">{t.management.stock.note}</p>
        </section>

        <VaccineStockSection
          supabase={supabase}
          windows={windows}
          headings={forecastHeadings}
          t={t}
          locale={locale}
          stocktaking={switches.medical}
        />

        {/* The price panel sets prices (units/actions.ts asks stock.medications at edit), so it is drawn only for an editor. */}
        {canEdit && (
          <>
            {conversions.error && (
              <p className="text-sm text-danger">
                {t.units.title}: {conversions.error}
              </p>
            )}
            <UnitsPanel
              kind="medication"
              mode="price"
              items={medications.map((medication) => ({
                id: medication.id,
                name: medication.name,
                baseUnit: doseUnitLabel(t, medication.dose_unit),
                conversions: conversions.data[medication.id] ?? [],
                costPerBase: medication.shownCost,
                costFromDelivery: medication.costFromDelivery,
              }))}
            />
          </>
        )}
      </div>
    </main>
  );
}
