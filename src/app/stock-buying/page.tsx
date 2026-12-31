import { ClipboardCheck, Pill, Ruler, Scale, ShoppingCart, Truck } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import Link from "@/components/Link";
import { StockRows, type HubRow } from "@/app/medicines-food/StockRows";
import { formatQuantity } from "@/lib/diets/options";
import { formatDate } from "@/lib/format";
import { getT } from "@/lib/i18n/get-t";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { loadDietStock } from "@/lib/management/diet-stock-load";
import { forecastWindows } from "@/lib/management/forecast-window";
import { loadMedicationStock } from "@/lib/management/medication-stock-load";
import { parseIncludeLead, parsePeriod } from "@/lib/management/purchasing";
import { loadPurchasing } from "@/lib/management/purchasing-load";
import { STOCK_RATE_DAYS } from "@/lib/management/stock";
import { stockAttention } from "@/lib/management/stock-attention";
import { shelterDate } from "@/lib/management/stock-usage";
import { loadStocktakingSwitches } from "@/lib/management/stocktaking-switches";
import { can } from "@/lib/permissions/can";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { requireRoute } from "@/lib/permissions/require";
import { latestDeliveries, lastCounts } from "./hub-data";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * Stock and buying (#mrhub t4): what is running low, the last count, the latest deliveries and what to buy. Each part asks
 * what the page it summarises asks, and reads the same loaders, so the figures cannot disagree with that page or with the
 * medicines-and-food hub.
 */
export default async function StockBuyingPage() {
  const { supabase, perms } = await requireRoute("/stock-buying");
  const { t, locale } = await getT();
  const s = t.stockBuying;

  const medStock = can(perms, "stock.medications", "read");
  const foodStock = can(perms, "stock.diets", "read");
  const count = can(perms, "stock.count");
  const delivery = can(perms, "stock.delivery");
  const purchasing = can(perms, "stock.purchasing");

  // Only the window the stock rate is read over: no other forecast is drawn here.
  const windows = forecastWindows(null).filter((w) => w.days === STOCK_RATE_DAYS);
  const rateWindow = 0;
  const switches = await loadStocktakingSwitches(supabase);
  const [meds, foods, counts, deliveries, buying] = await Promise.all([
    medStock ? loadMedicationStock(supabase, locale, windows) : null,
    foodStock ? loadDietStock(supabase, locale, windows) : null,
    count ? lastCounts(supabase, switches) : null,
    delivery ? latestDeliveries(supabase, locale) : null,
    // The period and lead time Purchasing opens on.
    purchasing ? loadPurchasing(supabase, t, locale, parsePeriod(undefined), parseIncludeLead(undefined)) : null,
  ]);

  const attention = stockAttention(meds, foods, switches, rateWindow);
  const low: HubRow[] = [
    ...(meds?.medications ?? []).flatMap((x) =>
      attention.medicines.has(x.id)
        ? [{ id: x.id, href: `/medicines-food/medicine/${x.id}`, name: x.name, unit: doseUnitLabel(t, x.dose_unit), stock: { figures: x.stock, reading: x.stockReading, purchaseUnit: x.purchaseUnit, stocktaking: true }, animals: null, forecast: [] }]
        : [],
    ),
    ...(foods?.dietTypes ?? []).flatMap((x) =>
      attention.food.has(x.id)
        ? [{ id: x.id, href: `/medicines-food/food/${x.id}`, name: x.name, unit: dietUnitLabel(t, x.unit), stock: { figures: x.stock, reading: x.stockReading, purchaseUnit: x.purchaseUnit, stocktaking: true }, animals: null, forecast: [] }]
        : [],
    ),
  ];
  const lowShown = (meds != null && switches.medical) || (foods != null && switches.food);

  const errors = [
    await dbErrorTextOrNull("stock-buying", meds?.medicationsResult.error),
    await dbErrorTextOrNull("stock-buying", meds?.forecastResults.find((r) => r.error)?.error),
    meds?.receipts.error,
    await dbErrorTextOrNull("stock-buying", foods?.typesResult.error),
    await dbErrorTextOrNull("stock-buying", foods?.forecastResults.find((r) => r.error)?.error),
    foods?.receipts.error,
    buying?.loadError,
  ].filter(Boolean);

  const latest = [counts?.medication?.last, counts?.diet?.last].filter((x): x is string => !!x).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  const figures = [
    ...(lowShown ? [{ label: s.runningLow, value: String(low.length) }] : []),
    ...(counts ? [{ label: s.lastCount, value: latest ? formatDate(shelterDate(latest), locale) : s.never }] : []),
    ...(deliveries ? [{ label: s.lastDelivery, value: deliveries[0] ? formatDate(deliveries[0].received_at, locale) : s.never }] : []),
    ...(buying ? [{ label: s.toBuy, value: String(buying.toBuy.length) }] : []),
  ];

  const link = (show: boolean, href: string, label: string, icon: typeof Pill) =>
    show ? <ActionLink key={href} href={href} label={label} icon={icon} iconOnlyOnMobile={false} /> : null;
  const medHub = routeFor("/medicines-food");
  const listClass = "divide-y divide-border rounded border border-border bg-surface";
  const more = (href: string, label: string) => (
    <Link href={href} className="inline-flex min-h-11 items-center self-start text-sm font-medium text-primary hover:underline">
      {label}
    </Link>
  );

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
        <p className="text-sm text-muted">{s.subtitle}</p>
      </div>

      {errors.length > 0 && <p className="text-sm text-danger">{s.couldntLoad(errors.join("; "))}</p>}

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

      <section aria-label={s.jobs} className="flex flex-wrap gap-2">
        {link(count, "/stocktake?tab=medications", t.management.stock.stocktakeLink, ClipboardCheck)}
        {link(delivery, "/deliveries/new", t.management.stock.deliveriesLink, Truck)}
        {link(!!medHub && canOpen(perms, medHub), "/medicines-food", t.medicinesFood.title, Pill)}
        {link(purchasing, "/management/purchasing", t.management.purchasing.link, ShoppingCart)}
        {link(can(perms, "stock.usage"), "/management/stock-usage", t.management.stockUsage.link, Scale)}
        {link(can(perms, "reference.types", "edit"), "/admin/units", t.nav.units, Ruler)}
        {/* Settings → Stocktaking is Admin's alone, as the page asks. */}
        {link(perms.isAdmin, "/admin/stocktaking", t.nav.stocktaking, ClipboardCheck)}
      </section>

      {(meds || foods) && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{s.runningLow}</h2>
          {lowShown ? <StockRows rows={low} empty={s.nothingLow} /> : <p className="text-sm text-muted">{s.stocktakingOff}</p>}
        </section>
      )}

      {counts && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{s.lastCount}</h2>
          {counts.medication || counts.diet ? (
            <ul className={listClass}>
              {([[s.medicines, counts.medication], [s.food, counts.diet]] as const).map(
                ([name, c]) =>
                  c && (
                    <li key={name} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm">
                      <span className="text-foreground">{name}</span>
                      <span className="text-muted">
                        {c.last ? formatDate(shelterDate(c.last), locale) : s.never}
                        {c.uncounted > 0 ? ` · ${s.uncounted(c.uncounted, c.total)}` : ""}
                      </span>
                    </li>
                  ),
              )}
            </ul>
          ) : (
            <p className="text-sm text-muted">{s.stocktakingOff}</p>
          )}
          {more("/stocktake", s.toStocktake)}
        </section>
      )}

      {deliveries && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{s.deliveries}</h2>
          {deliveries.length === 0 ? (
            <p className="text-sm text-muted">{s.noDeliveries}</p>
          ) : (
            <ul className={listClass}>
              {deliveries.map((r) => {
                const unit = !r.unit ? "" : r.item_kind === "described" ? r.unit : r.item_kind === "medication" ? doseUnitLabel(t, r.unit) : dietUnitLabel(t, r.unit);
                return (
                  <li key={r.id} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm">
                    <span className="text-foreground">{t.deliveries.recent.line(r.name, formatQuantity(Number(r.quantity)), unit)}</span>
                    <span className="text-muted">{[formatDate(r.received_at, locale), r.supplier].filter(Boolean).join(" · ")}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {more("/deliveries", s.toDeliveries)}
        </section>
      )}

      {buying && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{s.toBuy}</h2>
          {buying.groups.length === 0 ? (
            <p className="text-sm text-muted">{t.management.purchasing.nothingToBuy}</p>
          ) : (
            buying.groups.map((g) => (
              <div key={g.supplier ?? ""} className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold text-foreground">{g.supplier ?? t.management.purchasing.noSupplier}</h3>
                <ul className={listClass}>
                  {g.lines.map((l) => (
                    <li key={`${l.kind}:${l.name}`} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm">
                      <span className="text-foreground">{l.name}</span>
                      <span className="text-muted">{t.management.purchasing.qty(formatQuantity(l.quantity), l.unit)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
          {buying.notCounted.length > 0 && <p className="text-xs text-muted">{s.notCountedNote(buying.notCounted.length)}</p>}
          {more("/management/purchasing", s.toPurchasing)}
        </section>
      )}
    </main>
  );
}
