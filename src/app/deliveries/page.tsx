import { noteShownFiles } from "@/lib/photos/check-once";
import { StockBuyingLink } from "@/app/stock-buying/HubLink";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { Receipt, Scale } from "lucide-react";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { formatBahtPrice, formatDateTime } from "@/lib/format";
import { formatQuantity } from "@/lib/diets/options";
import { appUserLabel, loadAppUsersById } from "@/lib/auth/app-users";
import { can } from "@/lib/permissions/can";
import {
  sideOfCount,
} from "@/lib/management/stock-receipts";
import { CONVERSION_COLUMNS, groupConversions, type ConversionRow, type EnteredLine } from "@/lib/units";
import { DeleteDeliveryButton } from "./DeleteDeliveryButton";
import { BillPhotosSection } from "@/components/BillPhotosSection";
import { loadBillPhotos } from "@/lib/bills/photos";
import { canEditItemSettings } from "@/lib/permissions/item-settings";
import { promotionOffers, type DescribedRow } from "@/lib/management/described-lines";
import { BillTotalsLine } from "./BillTotalsLine";
import { PromoteOffers } from "./PromoteOffers";
import { moneyTotals, type MoneyRow } from "@/lib/management/delivery-money";
import { canUseBills } from "@/lib/bills/access";
import { FilterTags } from "@/components/FilterTags";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * /deliveries — record a delivery of one medication or food, and see (and
 * delete) the recent ones (backlog "Record stock deliveries, so Stock
 * between counts can state usage"; schema 0096). Outside /management, as
 * /stocktake is, because the people who take a delivery at the door are
 * staff (0096's write policy: admin, management, staff — not volunteers).
 * Reached from the menu (F-15: it had been a 20 px link at the top of
 * Stocktake), the Stocktake page's Record a delivery button, and Home.
 *
 * Two layouts of one screen, as Purchasing is: a phone gets one question
 * per screen (DeliverySteps), md and up the single form. Same server action,
 * same fields.
 */

type ItemRow = { id: string; name: string; labels: Labels; unit: string; label_drive_file_id?: string | null };

type ReceiptRow = {
  id: string;
  item_kind: "medication" | "diet_type" | "described";
  medication_id: string | null;
  diet_type_id: string | null;
  /** The bill this line is on (0308); null on a delivery recorded before bills had several lines. */
  delivery_id: string | null;
  /** A described line's words (item_kind described): it has no medication or diet to name it. */
  description: string | null;
  promoted_medication_id: string | null;
  promoted_diet_type_id: string | null;
  quantity: number | string;
  unit: string | null;
  received_at: string;
  supplier_id: string | null;
  note: string | null;
  recorded_by: string | null;
  /** What was typed and the factor stamped then (0118); null = entered in the base unit. */
  entered: EnteredLine[] | null;
};

/** How many recent deliveries the list shows. */
const RECENT = 50;

export default async function DeliveriesPage(props: PageProps<"/deliveries">) {
  const { supabase, perms } = await requirePermission("stock.delivery");

  const { t, locale, region } = await getT();
  const d = t.deliveries;
  const searchParams = await props.searchParams;
  // Old links carried the form's own ?tab= and ?cost=: they go on to the form.
  if (searchParams.tab || searchParams.cost) {
    const qs = new URLSearchParams();
    if (searchParams.tab === "diets") qs.set("tab", "diets");
    if (typeof searchParams.cost === "string") qs.set("cost", searchParams.cost);
    redirect(`/deliveries/new${qs.size ? `?${qs}` : ""}`);
  }

  // ?supplier= narrows the recent list to one supplier's lines (the supplier hub links here, #mrhub t5).
  const only = typeof searchParams.supplier === "string" && /^[0-9a-f-]{36}$/i.test(searchParams.supplier) ? searchParams.supplier : null;
  const recentReceipts = () => {
    const q = supabase
      .from("stock_receipts")
      .select(
        "id, item_kind, medication_id, diet_type_id, delivery_id, description, promoted_medication_id, promoted_diet_type_id, quantity, unit, received_at, supplier_id, note, recorded_by, entered",
      );
    return (only ? q.eq("supplier_id", only) : q).order("received_at", { ascending: false }).limit(RECENT).returns<ReceiptRow[]>();
  };

  const [medicationResult, dietResult, suppliersResult, receiptsResult, conversionsResult] = await Promise.all([
    supabase.from("stock_medications").select("id, name, labels, unit:dose_unit, label_drive_file_id").order("name").returns<ItemRow[]>(),
    supabase.from("stock_diet_types").select("id, name, labels, unit").order("name").returns<ItemRow[]>(),
    // Every vendor, archived too: an old delivery still names its supplier.
    // The form offers only the live ones.
    supabase
      .from("suppliers")
      .select("id, name, archived_at")
      .order("name")
      .returns<{ id: string; name: string; archived_at: string | null }[]>(),
    recentReceipts(),
    supabase.from("item_unit_conversions").select(CONVERSION_COLUMNS).returns<ConversionRow[]>(),
  ]);

  await noteShownFiles(supabase, (medicationResult.data ?? []).map((m) => m.label_drive_file_id));
  const conversions = groupConversions(conversionsResult.data ?? []);
  const medications = medicationResult.data ?? [];
  const diets = dietResult.data ?? [];
  const suppliers = suppliersResult.data ?? [];
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
  const itemName = new Map([...medications, ...diets].map((i) => [i.id, labelOr(i.labels, "name", locale, i.name)]));
  const receipts = receiptsResult.data ?? [];
  // A line on a bill shares the bill's photos and total (the header, 0308); a line from before bills keeps its own photos.
  const deliveryIds = [...new Set(receipts.flatMap((r) => (r.delivery_id ? [r.delivery_id] : [])))];
  // Counts of the listed items only, for the before / after tag.
  const medicationIds = [...new Set(receipts.flatMap((r) => (r.medication_id ? [r.medication_id] : [])))];
  const dietIds = [...new Set(receipts.flatMap((r) => (r.diet_type_id ? [r.diet_type_id] : [])))];
  const listed = [medicationIds.length ? `medication_id.in.(${medicationIds})` : null, dietIds.length ? `diet_type_id.in.(${dietIds})` : null].filter(Boolean).join(",");
  const [countsResult, billPhotos, headerPhotos, moneyResult, describedResult, recorders] = await Promise.all([
    listed
      ? supabase
          .from("stock_counts")
          .select("medication_id, diet_type_id, counted_at")
          .neq("source", "correction")
          .or(listed)
          .returns<{ medication_id: string | null; diet_type_id: string | null; counted_at: string }[]>()
      : Promise.resolve({ data: [], error: null }),
    loadBillPhotos(supabase, "stock_receipt", receipts.filter((r) => !r.delivery_id).map((r) => r.id)),
    loadBillPhotos(supabase, "stock_delivery", deliveryIds),
    deliveryIds.length
      ? supabase.rpc("delivery_money", { p_deliveries: deliveryIds })
      : Promise.resolve({ data: [], error: null }),
    // Every typed line, not only the recent ones: "typed more than once" is counted over all of them.
    supabase
      .from("stock_receipts")
      .select("id, description, unit, promoted_medication_id, promoted_diet_type_id")
      .eq("item_kind", "described")
      .returns<DescribedRow[]>(),
    loadAppUsersById(
      supabase,
      receipts.flatMap((r) => (r.recorded_by ? [r.recorded_by] : [])),
    ),
  ]);

  const countedAt = new Map<string, string[]>();
  for (const c of countsResult.data ?? []) {
    const id = c.medication_id ?? c.diet_type_id;
    if (!id) continue;
    const list = countedAt.get(id) ?? [];
    list.push(c.counted_at);
    countedAt.set(id, list);
  }
  const money = (moneyResult.data ?? []) as MoneyRow[];
  const priceOf = new Map(money.flatMap((m) => (m.price == null ? [] : [[m.receipt_id, Number(m.price)] as const])));
  const totalsOf = new Map(deliveryIds.map((id) => [id, moneyTotals(money.filter((m) => m.delivery_id === id))] as const));
  const offers = promotionOffers(describedResult.data ?? []);
  // Adding to a list needs the Settings write for that list as well as the delivery activity the page already asks.
  const mayPromote = { medication: canEditItemSettings(perms, "medication"), diet: can(perms, "diets.settings") };
  const shownBills = new Set<string>();

  const loadError =
    medicationResult.error ?? dietResult.error ?? countsResult.error ?? suppliersResult.error ?? conversionsResult.error;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{d.title}</h1>
        <p className="hidden text-sm text-muted md:block">{d.subtitle}</p>
        <StockBuyingLink perms={perms} t={t} />
        {canUseBills(perms) && (
          <Link
            href="/bills"
            className="mt-2 mr-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline md:min-h-0"
          >
            <Receipt aria-hidden="true" className="h-4 w-4" />
            {d.billsLink}
          </Link>
        )}
        {can(perms, "stock.usage") && (
          <Link
            href="/management/stock-usage"
            className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <Scale aria-hidden="true" className="h-4 w-4" />
            {t.management.stockUsage.link}
          </Link>
        )}
      </div>

      {loadError && (
        <p className="text-sm text-danger">
          {d.couldntLoad}: {await dbErrorText("deliveries", loadError)}
        </p>
      )}

      <Link href="/deliveries/new" className="inline-flex min-h-11 w-fit items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">{t.nav.deliveriesNew}</Link>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">{d.recent.title}</h2>
        {only && (
          <FilterTags
            label={t.common.showing}
            tags={[{ key: "supplier", label: t.supplierHub.onlySupplier(supplierName.get(only) ?? "—"), href: "/deliveries", removeLabel: t.common.removeFilter(supplierName.get(only) ?? "—") }]}
          />
        )}
        {offers.length > 0 && (mayPromote.medication || mayPromote.diet) && (
          <PromoteOffers offers={offers} mayMedication={mayPromote.medication} mayDiet={mayPromote.diet} />
        )}
        {receiptsResult.error && (
          <p className="text-sm text-danger">
            {d.couldntLoad}: {await dbErrorText("deliveries", receiptsResult.error)}
          </p>
        )}
        {receipts.length === 0 && !receiptsResult.error ? (
          <p className="text-sm text-muted">{d.recent.empty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded border border-border">
            {receipts.map((r) => {
              const isMed = r.item_kind === "medication";
              // A described line (0308) has neither a medication nor a diet: its words are its name, its unit was typed.
              const isDescribed = r.item_kind === "described";
              const id = isDescribed ? "" : ((isMed ? r.medication_id : r.diet_type_id) ?? "");
              const unit = !r.unit ? "" : isDescribed ? r.unit : isMed ? doseUnitLabel(t, r.unit) : dietUnitLabel(t, r.unit);
              const name = isDescribed ? (r.description ?? "—") : (itemName.get(id) ?? "—");
              // The bill's total and photos are shown once, on its first line in the list.
              const firstOfBill = r.delivery_id != null && !shownBills.has(r.delivery_id);
              if (r.delivery_id) shownBills.add(r.delivery_id);
              const supplier = r.supplier_id ? supplierName.get(r.supplier_id) : undefined;
              const recorder = r.recorded_by ? recorders.get(r.recorded_by) : undefined;
              // On a day the item was counted, the minute shown can be the
              // count's own, so say which side of it the delivery fell.
              const price = priceOf.get(r.id) ?? null;
              const side = isDescribed ? null : sideOfCount(r.received_at, countedAt.get(id) ?? []);
              return (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium text-foreground">
                      {d.recent.line(name, formatQuantity(Number(r.quantity)), unit)}
                    </span>
                    {/* The amounts stored on the row, never a live conversion. */}
                    {r.entered && (
                      <span className="text-xs text-muted">
                        {r.entered
                          .map((line) =>
                            t.units.entry.recent(
                              formatQuantity(line.quantity),
                              labelOr(conversions[id]?.find((c) => c.unit === line.unit)?.labels, "unit", locale, line.unit),
                              formatQuantity(Number(r.quantity)),
                              unit,
                            ),
                          )
                          .join(" + ")}
                      </span>
                    )}
                    <span className="text-xs text-muted">
                      {[
                        formatDateTime(r.received_at, locale),
                        isDescribed ? d.kinds.described : isMed ? d.kinds.medication : d.kinds.diet,
                        supplier ? d.recent.from(supplier) : null,
                        price == null ? null : price === 0 ? d.recent.donated : formatBahtPrice(price, locale, region.currencyCode),
                        recorder ? d.recent.by(appUserLabel(recorder)) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {side && (
                      <span className="w-fit rounded bg-surface px-1.5 py-0.5 text-xs text-foreground">
                        {d.recent.side[side]}
                      </span>
                    )}
                    {isDescribed && <span className="text-xs text-muted">{d.recent.notStock}</span>}
                    {r.note && <span className="text-xs text-foreground">{r.note}</span>}
                    {r.delivery_id == null && (
                      <BillPhotosSection kind="stock_receipt" ownerId={r.id} photos={billPhotos.get(r.id) ?? []} canAdd={can(perms, "stock.delivery")} />
                    )}
                    {firstOfBill && r.delivery_id && (
                      <div className="mt-1 flex flex-col gap-1 rounded border border-border bg-surface px-3 py-2">
                        <BillTotalsLine totals={totalsOf.get(r.delivery_id) ?? null} />
                        <BillPhotosSection kind="stock_delivery" ownerId={r.delivery_id} photos={headerPhotos.get(r.delivery_id) ?? []} canAdd={false} />
                      </div>
                    )}
                  </div>
                  <DeleteDeliveryButton id={r.id} label={name === "—" ? "" : name} />
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-muted">{d.recent.note(RECENT)}</p>
      </section>
    </main>
  );
}
