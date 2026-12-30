import { redirect } from "next/navigation";
import { MedicationStockCards } from "@/app/management/medications/MedicationStockCards";
import { MedicationsTable, type MedicationDefinitionRow } from "@/app/admin/medications/MedicationsTable";
import { UnitsPanel } from "@/components/UnitsPanel";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { doseUnitLabel } from "@/lib/i18n/enum-labels";
import { forecastWindows, parseCustomWindow } from "@/lib/management/forecast-window";
import { loadMedicationStock } from "@/lib/management/medication-stock-load";
import { loadMedicinePeople } from "@/lib/management/item-people";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";
import { can } from "@/lib/permissions/can";
import { canEditItemSettings } from "@/lib/permissions/item-settings";
import { requireRoute } from "@/lib/permissions/require";
import { refuseFor } from "@/lib/auth/require-role";
import { ItemHeader, ItemFigures, WhoSection, figuresOf } from "../../ItemParts";

/** One medicine (#mrhub t2): stock and reordering, who is on it, settings. Each section asks what its old page asks. */
export default async function MedicinePage(props: PageProps<"/medicines-food/medicine/[id]">) {
  const { id } = await props.params;
  const { supabase, perms } = await requireRoute("/medicines-food");
  const stockRead = can(perms, "stock.medications", "read");
  const who = can(perms, "medical.prescriptions", "read");
  const settings = canEditItemSettings(perms, "medication");
  if (!stockRead && !who && !settings) refuseFor(perms);
  const canEdit = can(perms, "stock.medications", "edit");

  const { t, locale, region } = await getT();
  const m = t.medicinesFood;
  const searchParams = await props.searchParams;
  const custom = parseCustomWindow(searchParams);
  const windows = forecastWindows(custom && "window" in custom ? custom.window : null);

  const [switches, loaded, people, nameRow] = await Promise.all([
    loadStocktakingSwitches(supabase),
    stockRead ? loadMedicationStock(supabase, locale, windows) : null,
    who ? loadMedicinePeople(supabase) : null,
    stockRead
      ? null
      : supabase.from("medication_list_medications").select("name, labels").eq("id", id).maybeSingle<{ name: string; labels: Labels }>(),
  ]);
  const row = loaded?.medications.find((x) => x.id === id) ?? null;
  const name = row?.name ?? (nameRow?.data ? labelOr(nameRow.data.labels, "name", locale, nameRow.data.name) : null);
  // Merged or deleted from the settings section below, or a stale link: back to the list.
  if (!name) redirect("/medicines-food");

  let definitions: MedicationDefinitionRow[] = [];
  if (settings) {
    const [all, prescriptions] = await Promise.all([
      supabase.from("medication").select("id, name, labels, dose_unit, strength_value, strength_unit").order("name").returns<Omit<MedicationDefinitionRow, "prescription_count">[]>(),
      supabase.from("prescriptions").select("medication_id").returns<{ medication_id: string }[]>(),
    ]);
    const counts = new Map<string, number>();
    for (const p of prescriptions.data ?? []) counts.set(p.medication_id, (counts.get(p.medication_id) ?? 0) + 1);
    definitions = (all.data ?? []).map((d) => ({ ...d, prescription_count: counts.get(d.id) ?? 0 }));
  }

  const headings = windows.map((w) =>
    w.days != null
      ? t.management.medications.table.forecastHeading(w.days)
      : t.management.forecastWindow.heading(formatDate(w.from, locale), formatDate(w.to, locale)),
  );
  const unit = row ? doseUnitLabel(t, row.dose_unit) : null;
  const figures = figuresOf({
    t,
    locale,
    currency: region.currencyCode,
    stock: row && switches.medical ? { figures: row.stock, reading: row.stockReading } : null,
    unit,
    animals: people ? (people.byItem.get(id)?.length ?? 0) : null,
    cost: row ? (row.forecast[windows.findIndex((w) => w.days === 30)]?.quantity ?? 0) * (row.shownCost ?? 0) : null,
  });

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <ItemHeader name={name} back={m.back} />
      <ItemFigures figures={figures} />

      {loaded && row && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">{m.stockSection}</h2>
          {!switches.medical && <p className="text-sm text-foreground">{t.management.stock.stocktakingOff}</p>}
          <MedicationStockCards medications={[row]} forecastHeadings={headings} stocktaking={switches.medical} canEdit={canEdit} />
          {canEdit && (
            <UnitsPanel
              kind="medication"
              mode="price"
              items={[{ id: row.id, name: row.name, baseUnit: unit!, conversions: loaded.conversions.data[row.id] ?? [], costPerBase: row.shownCost, costFromDelivery: row.costFromDelivery }]}
            />
          )}
        </section>
      )}

      {people && <WhoSection title={m.whoSection} animals={people.byItem.get(id) ?? []} empty={m.nobody} locale={locale} />}

      {settings && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">{m.settings}</h2>
          <MedicationsTable medications={definitions.filter((d) => d.id === id)} mergeCandidates={definitions} />
          <UnitsPanel
            kind="medication"
            mode="conversions"
            items={definitions.filter((d) => d.id === id).map((d) => ({
              id: d.id,
              name: d.name,
              baseUnit: doseUnitLabel(t, d.dose_unit),
              conversions: loaded?.conversions.data[d.id] ?? [],
              costPerBase: null,
            }))}
          />
        </section>
      )}
    </main>
  );
}
