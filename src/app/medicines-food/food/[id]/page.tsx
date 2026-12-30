import { redirect } from "next/navigation";
import { ListChecks } from "lucide-react";
import { DietStockCards } from "@/app/management/diets/DietStockCards";
import { ActionLink } from "@/components/ActionLink";
import { UnitsPanel } from "@/components/UnitsPanel";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { dietUnitLabel } from "@/lib/i18n/enum-labels";
import { forecastWindows, parseCustomWindow } from "@/lib/management/forecast-window";
import { loadDietStock } from "@/lib/management/diet-stock-load";
import { loadFoodPeople } from "@/lib/management/item-people";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";
import { can } from "@/lib/permissions/can";
import { requireRoute } from "@/lib/permissions/require";
import { refuseFor } from "@/lib/auth/require-role";
import { ItemHeader, ItemFigures, WhoSection, figuresOf } from "../../ItemParts";

/** One food, an ingredient that is bought and counted (#mrhub t2). Recipes stay their own pages. */
export default async function FoodPage(props: PageProps<"/medicines-food/food/[id]">) {
  const { id } = await props.params;
  const { supabase, perms } = await requireRoute("/medicines-food");
  const stockRead = can(perms, "stock.diets", "read");
  const who = can(perms, "medical.diet", "read");
  const settings = can(perms, "diets.settings");
  if (!stockRead && !who && !settings) refuseFor(perms);
  const canEdit = can(perms, "stock.diets", "edit");

  const { t, locale, region } = await getT();
  const m = t.medicinesFood;
  const searchParams = await props.searchParams;
  const custom = parseCustomWindow(searchParams);
  const windows = forecastWindows(custom && "window" in custom ? custom.window : null);

  const [switches, loaded, people, nameRow] = await Promise.all([
    loadStocktakingSwitches(supabase),
    stockRead ? loadDietStock(supabase, locale, windows) : null,
    who ? loadFoodPeople(supabase) : null,
    stockRead
      ? null
      : supabase.from("picker_diet_types").select("name, labels").eq("id", id).maybeSingle<{ name: string; labels: Labels }>(),
  ]);
  const row = loaded?.dietTypes.find((x) => x.id === id) ?? null;
  const name = row?.name ?? (nameRow?.data ? labelOr(nameRow.data.labels, "name", locale, nameRow.data.name) : null);
  if (!name) redirect("/medicines-food");

  const headings = windows.map((w) =>
    w.days != null
      ? t.management.diets.table.forecastHeading(w.days)
      : t.management.forecastWindow.heading(formatDate(w.from, locale), formatDate(w.to, locale)),
  );
  const unit = row ? dietUnitLabel(t, row.unit) : null;
  const figures = figuresOf({
    t,
    locale,
    currency: region.currencyCode,
    stock: row && switches.food ? { figures: row.stock, reading: row.stockReading } : null,
    unit,
    animals: people ? (people.byItem.get(id)?.length ?? 0) : null,
    cost: row ? (row.forecast[windows.findIndex((w) => w.days === 30)]?.cost ?? 0) : null,
  });

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <ItemHeader name={name} back={m.back} />
      <ItemFigures figures={figures} />

      {loaded && row && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">{m.stockSection}</h2>
          {!switches.food && <p className="text-sm text-foreground">{t.management.stock.stocktakingOff}</p>}
          <DietStockCards dietTypes={[row]} forecastHeadings={headings} stocktaking={switches.food} canEdit={canEdit} />
          {canEdit && (
            <UnitsPanel
              kind="diet"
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
          <div>
            <ActionLink href={`/admin/diets/ingredients/${id}`} label={m.foodSettings} icon={ListChecks} iconOnlyOnMobile={false} />
          </div>
        </section>
      )}
    </main>
  );
}
