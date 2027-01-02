import { noteShownFiles } from "@/lib/photos/check-once";
import Link from "@/components/Link";
import { labelOr } from "@/lib/i18n/labels";
import { billCostParam } from "@/lib/bills/cost-param";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { todayIso } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { countDaysByItem, type DeliveryKind } from "@/lib/management/stock-receipts";
import { CONVERSION_COLUMNS, groupConversions, type ConversionRow } from "@/lib/units";
import { DeliverySteps } from "../DeliverySteps";
import { RecordDeliveryForm, type DeliveryFormItem } from "../RecordDeliveryForm";
import { dbErrorText } from "@/lib/db-error-text";

type ItemRow = { id: string; name: string; labels: import("@/lib/i18n/labels").Labels | null; unit: string; label_drive_file_id?: string | null };

/**
 * /deliveries/new — record a delivery (#fmspl t5), split off the list at /deliveries.
 * Asks stock.delivery, the activity the list page and recordDelivery (deliveries/actions.ts) ask.
 * Two layouts of one form, as the list page had them: a phone gets DeliverySteps, md and up the single form.
 */
export default async function NewDeliveryPage(props: PageProps<"/deliveries/new">) {
  const { supabase, perms } = await requirePermission("stock.delivery");
  const { t, locale } = await getT();
  const d = t.deliveries;
  const searchParams = await props.searchParams;
  const initialKind: DeliveryKind = searchParams.tab === "diets" ? "diet" : "medication";
  const billCost = billCostParam(searchParams.cost);

  const [medicationResult, dietResult, countsResult, suppliersResult, conversionsResult] = await Promise.all([
    supabase.from("stock_medications").select("id, name, labels, unit:dose_unit, label_drive_file_id").order("name").returns<ItemRow[]>(),
    supabase.from("stock_diet_types").select("id, name, labels, unit").order("name").returns<ItemRow[]>(),
    supabase
      .from("stock_counts")
      .select("medication_id, diet_type_id, counted_at")
      .neq("source", "correction")
      .returns<{ medication_id: string | null; diet_type_id: string | null; counted_at: string }[]>(),
    supabase.from("suppliers").select("id, name, archived_at").order("name").returns<{ id: string; name: string; archived_at: string | null }[]>(),
    supabase.from("item_unit_conversions").select(CONVERSION_COLUMNS).returns<ConversionRow[]>(),
  ]);

  await noteShownFiles(supabase, (medicationResult.data ?? []).map((m) => m.label_drive_file_id));
  const conversions = groupConversions(conversionsResult.data ?? []);
  const toItem =
    (unitLabel: (unit: string) => string) =>
    (row: ItemRow): DeliveryFormItem => ({
      id: row.id,
      name: labelOr(row.labels, "name", locale, row.name),
      unit: unitLabel(row.unit),
      labelFileId: row.label_drive_file_id ?? null,
      conversions: conversions[row.id] ?? [],
    });
  const counts = countsResult.data ?? [];
  const countDays = {
    medication: countDaysByItem(counts.flatMap((c) => (c.medication_id ? [{ item_id: c.medication_id, counted_at: c.counted_at }] : []))),
    diet: countDaysByItem(counts.flatMap((c) => (c.diet_type_id ? [{ item_id: c.diet_type_id, counted_at: c.counted_at }] : []))),
  };
  const formProps = {
    initialKind,
    today: todayIso(),
    items: {
      medication: (medicationResult.data ?? []).map(toItem((u) => doseUnitLabel(t, u))),
      diet: (dietResult.data ?? []).map(toItem((u) => dietUnitLabel(t, u))),
    },
    countDays,
    suppliers: (suppliersResult.data ?? []).filter((s) => s.archived_at == null).map(({ id, name }) => ({ id, name })),
    canStarSupplier: can(perms, "suppliers.directory", "edit"),
    billCost,
    reviews: can(perms, "bills.all"),
  };
  const loadError = medicationResult.error ?? dietResult.error ?? countsResult.error ?? suppliersResult.error ?? conversionsResult.error;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.nav.deliveriesNew}</h1>
        <p className="hidden text-sm text-muted md:block">{d.subtitle}</p>
        <Link href="/deliveries" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline md:min-h-0">{d.title}</Link>
      </div>
      {loadError && (
        <p className="text-sm text-danger">
          {d.couldntLoad}: {await dbErrorText("deliveries.new", loadError)}
        </p>
      )}
      <div className="md:hidden">
        <DeliverySteps {...formProps} />
      </div>
      <div className="hidden md:block">
        <RecordDeliveryForm {...formProps} />
      </div>
    </main>
  );
}
