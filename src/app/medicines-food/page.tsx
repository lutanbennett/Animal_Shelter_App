import { Apple, ArrowUpDown, ClipboardCheck, Pill, Plus, Scale, ShoppingCart, Syringe, Truck, Utensils } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { ForecastWindowPicker } from "@/components/ForecastWindowPicker";
import { formatBaht, formatDate } from "@/lib/format";
import { formatQuantity } from "@/lib/diets/options";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { forecastWindows, parseCustomWindow } from "@/lib/management/forecast-window";
import { loadMedicationStock } from "@/lib/management/medication-stock-load";
import { loadDietStock } from "@/lib/management/diet-stock-load";
import { loadFoodPeople, loadMedicinePeople } from "@/lib/management/item-people";
import { receivedSinceCount } from "@/lib/management/purchasing";
import { attentionFor, type Attention } from "@/lib/management/reorder";
import { STOCK_RATE_DAYS } from "@/lib/management/stock";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";
import { can } from "@/lib/permissions/can";
import { requireRoute } from "@/lib/permissions/require";
import { StockRows, type HubRow } from "./StockRows";

/**
 * Medicines and food (#mrhub t2, docs/decisions/2026-12-30-mrhub-shape.md): what needs attention, four figures, today's
 * jobs and a list of each. Every part asks what the page or action it replaces asks; the stock figures come from the
 * same loaders as Management → Medication stock and → Diet stock, so the two cannot disagree.
 */
export default async function MedicinesFoodPage(props: PageProps<"/medicines-food">) {
  const { supabase, perms } = await requireRoute("/medicines-food");
  const { t, locale, region } = await getT();
  const m = t.medicinesFood;
  const searchParams = await props.searchParams;

  const medStock = can(perms, "stock.medications", "read");
  const foodStock = can(perms, "stock.diets", "read");
  const medWho = can(perms, "medical.prescriptions", "read");
  const foodWho = can(perms, "medical.diet", "read");

  const custom = parseCustomWindow(searchParams);
  const windows = forecastWindows(custom && "window" in custom ? custom.window : null);
  const rateWindow = windows.findIndex((w) => w.days === STOCK_RATE_DAYS);
  const headings = windows.map((w) =>
    w.days != null
      ? t.management.medications.table.forecastHeading(w.days)
      : t.management.forecastWindow.heading(formatDate(w.from, locale), formatDate(w.to, locale)),
  );

  const [switches, meds, foods, medPeople, foodPeople, medNames, foodNames] = await Promise.all([
    loadStocktakingSwitches(supabase),
    medStock ? loadMedicationStock(supabase, locale, windows) : null,
    foodStock ? loadDietStock(supabase, locale, windows) : null,
    medWho ? loadMedicinePeople(supabase) : null,
    foodWho ? loadFoodPeople(supabase) : null,
    // Names for a login that reads who but no stock: the views the medication and feeding lists read.
    medWho && !medStock
      ? supabase.from("medication_list_medications").select("id, name, labels, dose_unit").order("name").returns<{ id: string; name: string; labels: Labels; dose_unit: string }[]>()
      : null,
    foodWho && !foodStock
      ? supabase.from("picker_diet_types").select("id, name, labels, unit").order("name").returns<{ id: string; name: string; labels: Labels; unit: string }[]>()
      : null,
  ]);

  const soon: string[] = [];
  const below: string[] = [];
  let toReorder = 0;
  let cost30 = 0;
  const flag = (name: string, attention: Attention) => {
    if (!attention) return;
    toReorder += 1;
    (attention === "soon" ? soon : below).push(name);
  };

  const medReceived = meds
    ? receivedSinceCount(meds.receipts.data, new Map((meds.medicationsResult.data ?? []).map((r) => [r.id, r.stock_counted_at])))
    : new Map<string, number>();
  const foodReceived = foods
    ? receivedSinceCount(foods.receipts.data, new Map((foods.typesResult.data ?? []).map((r) => [r.id, r.stock_counted_at])))
    : new Map<string, number>();

  const medicineRows: HubRow[] = meds
    ? meds.medications.map((x) => {
        const unit = doseUnitLabel(t, x.dose_unit);
        if (switches.medical) {
          flag(x.name, attentionFor(x.stock, x.stockReading, x.safetyStock, x.forecast[rateWindow]?.quantity ?? 0, medReceived.get(x.id) ?? 0));
        }
        cost30 += (x.forecast[rateWindow]?.quantity ?? 0) * (x.shownCost ?? 0);
        return {
          id: x.id,
          href: `/medicines-food/medicine/${x.id}`,
          name: x.name,
          unit,
          stock: { figures: x.stock, reading: x.stockReading, purchaseUnit: x.purchaseUnit, stocktaking: switches.medical },
          animals: medPeople ? (medPeople.byItem.get(x.id)?.length ?? 0) : null,
          forecast: x.forecast.map((w, i) => ({
            heading: headings[i],
            text: w.doses > 0 ? t.management.medications.table.forecastQuantity(w.quantity, unit) : t.management.medications.table.noneDue,
          })),
        };
      })
    : (medNames?.data ?? []).map((x) => ({
        id: x.id,
        href: `/medicines-food/medicine/${x.id}`,
        name: labelOr(x.labels, "name", locale, x.name),
        unit: null,
        stock: null,
        animals: medPeople?.byItem.get(x.id)?.length ?? 0,
        forecast: [],
      }));

  const foodRows: HubRow[] = foods
    ? foods.dietTypes.map((x) => {
        const unit = dietUnitLabel(t, x.unit);
        if (switches.food) {
          flag(x.name, attentionFor(x.stock, x.stockReading, x.safetyStock, x.forecast[rateWindow]?.quantity ?? 0, foodReceived.get(x.id) ?? 0));
        }
        cost30 += x.forecast[rateWindow]?.cost ?? 0;
        return {
          id: x.id,
          href: `/medicines-food/food/${x.id}`,
          name: x.name,
          unit,
          stock: { figures: x.stock, reading: x.stockReading, purchaseUnit: x.purchaseUnit, stocktaking: switches.food },
          animals: foodPeople ? (foodPeople.byItem.get(x.id)?.length ?? 0) : null,
          forecast: x.forecast.map((w, i) => ({
            heading: headings[i],
            text:
              w.residents > 0
                ? `${t.management.diets.table.forecastQuantity(formatQuantity(w.quantity), unit)} · ${formatBaht(w.cost, locale, region.currencyCode)}`
                : t.management.diets.table.noneDue,
          })),
        };
      })
    : (foodNames?.data ?? []).map((x) => ({
        id: x.id,
        href: `/medicines-food/food/${x.id}`,
        name: labelOr(x.labels, "name", locale, x.name),
        unit: null,
        stock: null,
        animals: foodPeople?.byItem.get(x.id)?.length ?? 0,
        forecast: [],
      }));

  const errors = [
    meds?.medicationsResult.error?.message,
    meds?.forecastResults.find((r) => r.error)?.error?.message,
    meds?.receipts.error,
    foods?.typesResult.error?.message,
    foods?.forecastResults.find((r) => r.error)?.error?.message,
    foods?.receipts.error,
    medPeople?.error,
    foodPeople?.error,
    medNames?.error?.message,
    foodNames?.error?.message,
  ].filter(Boolean);

  const hasStock = meds != null || foods != null;
  const stocktaking = (meds != null && switches.medical) || (foods != null && switches.food);
  const figures = [
    ...(stocktaking ? [{ label: m.toReorder, value: String(toReorder) }] : []),
    ...(medPeople ? [{ label: m.onMedicine, value: String(medPeople.total) }] : []),
    ...(foodPeople ? [{ label: m.onSpecialDiet, value: String(foodPeople.total) }] : []),
    ...(hasStock ? [{ label: m.cost30, value: formatBaht(cost30, locale, region.currencyCode) }] : []),
  ];

  const link = (show: boolean, href: string, label: string, icon: typeof Pill) =>
    show ? <ActionLink key={href} href={href} label={label} icon={icon} iconOnlyOnMobile={false} /> : null;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{m.title}</h1>
        <p className="text-sm text-muted">{m.subtitle}</p>
      </div>

      {errors.length > 0 && <p className="text-sm text-danger">{m.couldntLoad(errors.join("; "))}</p>}

      {stocktaking && errors.length === 0 && (
        <p className="rounded border border-border bg-surface p-3 text-sm font-medium text-foreground">
          {soon.length + below.length === 0
            ? m.nothingNeeds
            : [soon.length ? m.soon(soon.join(", ")) : "", below.length ? m.below(below.join(", ")) : ""].filter(Boolean).join(" ")}
        </p>
      )}

      {figures.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {figures.map((f) => (
            <div key={f.label} className="rounded border border-border bg-surface p-3">
              <dt className="text-xs font-medium text-muted">{f.label}</dt>
              <dd className="text-2xl font-semibold text-foreground">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <section aria-label={m.jobs} className="flex flex-wrap gap-2">
        {link(can(perms, "stock.count"), "/stocktake?tab=medications", t.management.stock.stocktakeLink, ClipboardCheck)}
        {link(can(perms, "stock.delivery"), "/deliveries/new", t.management.stock.deliveriesLink, Truck)}
        {link(can(perms, "stock.purchasing"), "/management/purchasing", t.management.purchasing.link, ShoppingCart)}
        {link(can(perms, "stock.usage"), "/management/stock-usage", t.management.stockUsage.link, Scale)}
        {link(medWho, "/operations/medication-list", t.nav.medicationList, Pill)}
        {link(foodWho, "/operations/feeding-list", t.nav.feedingList, Utensils)}
        {link(foodWho, "/medical/diets", t.appHome.jobs.feedSpecialDiets, Apple)}
        {link(medStock, "/management/medications", m.vaccines, Syringe)}
      </section>

      {hasStock && (
        <ForecastWindowPicker
          from={custom && "window" in custom ? custom.window.from : ""}
          to={custom && "window" in custom ? custom.window.to : ""}
          invalid={custom != null && "invalid" in custom}
        />
      )}

      {(medStock || medWho) && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">{m.medicines}</h2>
          <div className="flex flex-wrap gap-2">
            {/* The new-medicine page asks reference.types; the cupboard order screen asks stock edit. */}
            {link(can(perms, "reference.types"), "/admin/medications/new", m.addMedicine, Plus)}
            {link(can(perms, "stock.medications", "edit"), "/management/medications?view=order", m.cupboardMedicines, ArrowUpDown)}
          </div>
          <StockRows rows={medicineRows} empty={m.noMedicines} />
        </section>
      )}

      {(foodStock || foodWho || can(perms, "diets.settings")) && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">{m.food}</h2>
          <div className="flex flex-wrap gap-2">
            {link(can(perms, "diets.settings"), "/admin/diets", m.recipes, Utensils)}
            {link(can(perms, "stock.diets", "edit"), "/management/diets?view=order", m.cupboardFood, ArrowUpDown)}
          </div>
          {(foodStock || foodWho) && <StockRows rows={foodRows} empty={m.noFood} />}
        </section>
      )}
      {hasStock && <p className="text-xs text-muted">{t.management.stock.note}</p>}
    </main>
  );
}
