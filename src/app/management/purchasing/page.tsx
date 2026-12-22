import { localLabel } from "@/lib/translations/labels";
import Link from "next/link";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { ChevronDown } from "lucide-react";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { formatDate } from "@/lib/format";
import { toCsv } from "@/lib/csv";
import { formatQuantity } from "@/lib/diets/options";
import { CsvDownloadButton } from "@/components/CsvDownloadButton";
import { PrintButton } from "@/components/PrintButton";
import { PurchasingPhone, type PhoneItem } from "./PurchasingPhone";
import { loadConversions } from "@/lib/units-server";
import { loadStocktakingSwitches, switchFor } from "@/lib/management/stocktaking-switches";
import { defaultUnit } from "@/lib/units";
import { loadPricedReceipts, loadReceipts } from "@/lib/management/receipts-server";
import { STOCK_RATE_DAYS } from "@/lib/management/stock";
import { shelterDate } from "@/lib/management/stock-usage";
import {
  PURCHASE_PERIOD_DAYS,
  groupBySupplier,
  latestSizePrices,
  parseIncludeLead,
  parsePeriod,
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

/**
 * Management → Purchasing: how much of each medicine and food to buy for a
 * period, with the working in every row. The sum and its rules are in
 * src/lib/management/purchasing.ts; "expected stock now" is the same
 * helper (stock.ts) Medications' and Diets' days-of-stock use.
 */

type Kind = "medication" | "diet";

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

type Item = {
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

export default async function PurchasingPage(props: PageProps<"/management/purchasing">) {
  const { supabase, perms } = await requirePermission("stock.purchasing");
  const { t, locale } = await getT();
  const p = t.management.purchasing;
  const searchParams = await props.searchParams;
  const period = parsePeriod(searchParams.days);
  const includeLead = parseIncludeLead(searchParams.lead);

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
    medResult.error?.message ??
    dietResult.error?.message ??
    medReceipts.error ??
    dietReceipts.error ??
    medPriced.error ??
    dietPriced.error ??
    medConversions.error ??
    dietConversions.error ??
    forecastError;

  function build(kind: Kind, rows: ItemQueryRow[]): Item[] {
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
  // Which areas are switched off, named once above the list; the rows say it too.
  const offAreas = [
    ...(switches.food ? [] : [t.management.stock.areaFood]),
    ...(switches.medical ? [] : [t.management.stock.areaMedical]),
  ];

  const csv = toCsv([
    [p.csv.supplier, p.csv.kind, p.csv.item, p.csv.buy, p.csv.unit, p.csv.inBase, p.csv.baseUnit],
    ...groups.flatMap((g) =>
      g.lines.map((l) => [
        g.supplier ?? p.noSupplier,
        l.kind === "medication" ? p.sections.medication : p.sections.diet,
        l.name,
        formatQuantity(l.quantity),
        l.unit,
        formatQuantity(l.baseQuantity),
        l.baseUnit,
      ]),
    ),
  ]);

  const periodLabel = (n: number) => p.periods[String(n) as "7" | "14" | "30"];
  const href = (days: number, lead: boolean) => `/management/purchasing?days=${days}${lead ? "" : "&lead=off"}`;
  const chip = (active: boolean) =>
    `rounded border px-3 py-1.5 text-sm font-medium ${
      active ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted hover:bg-surface-hover"
    }`;

  const q = (n: number) => formatQuantity(Math.round(n * 100) / 100);

  function working(item: Item) {
    const r = item.row;
    const u = item.unitLabel;
    const lead = includeLead && item.leadDays ? item.leadDays : 0;
    const needLine = p.working.need(
      q(r.periodUse),
      r.windowDays,
      lead > 0 ? p.working.withLead(period, lead) : "",
      u,
      r.safetyStock != null && r.safetyStock > 0 ? p.working.safety(q(r.safetyStock)) : "",
      q(r.needed),
    );
    if (r.state === "notCounted") {
      return (
        <div className="flex flex-col gap-1">
          <span className="font-medium text-warning">{p.working.neverCounted}</span>
          <span className="text-xs">{needLine}</span>
        </div>
      );
    }
    if (r.state === "off") {
      return (
        <div className="flex flex-col gap-1">
          <span>{p.working.switchedOff}</span>
          <span className="text-xs">{needLine}</span>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-1">
        <span>
          {p.working.counted(
            q(r.counted as number),
            u,
            formatDate(shelterDate(r.countedAt as string), locale),
            r.countedDaysAgo ?? 0,
          )}
          {" · "}
          {p.working.used(q(r.usedSince))}
          {" · "}
          {p.working.received(q(r.receivedSince))}
          {" → "}
          <span className="text-foreground">
            {r.expected != null && r.expected <= 0 ? p.working.usedUp : p.working.expected(q(r.expected as number), u)}
          </span>
        </span>
        <span className="text-xs">{needLine}</span>
        {r.stale && <span className="text-xs font-medium text-danger">{p.working.stale(r.countedDaysAgo ?? 0)}</span>}
      </div>
    );
  }

  /** The same need in the other sizes, cheapest first, each rounded up so it is never less than needed. */
  function OtherSizes({ item }: { item: Item }) {
    if (item.others.length === 0) return null;
    return (
      <span className="mt-1 block text-xs text-muted">
        {p.others(
          item.others
            .map((a) => p.otherSize(String(a.packs), a.label, formatQuantity(a.base), item.unitLabel))
            .join(p.orJoin),
        )}
      </span>
    );
  }

  function buyCell(item: Item) {
    const r = item.row;
    if (!(r.buy && r.buy > 0)) return <span className="text-muted">{p.nothingToBuy}</span>;
    if (r.packs != null && item.pack) {
      return (
        <>
          <span className="font-medium text-foreground">{p.qty(String(r.packs), item.pack.unit)}</span>
          <br />
          <span className="text-xs text-muted">{p.equals(formatQuantity(r.buy), item.unitLabel)}</span>
          <OtherSizes item={item} />
        </>
      );
    }
    return <span className="font-medium text-foreground">{p.qty(formatQuantity(r.buy), item.unitLabel)}</span>;
  }

  /**
   * What the table shows and what it folds. A row folds only when there is
   * nothing to buy AND the figure behind that is trustworthy: a never-counted
   * item is assumed to have none on the shelf, and a stale count may be out of
   * date, so "nothing to buy" there is a guess and the warning must stay on
   * the page. Order: to buy, then never-counted / stale, then the fold.
   */
  function split(items: Item[]) {
    const toBuy = (i: Item) => (i.row.buy ?? 0) > 0;
    const untrusted = (i: Item) => i.row.state === "notCounted" || i.row.stale;
    return {
      shown: [...items.filter(toBuy), ...items.filter((i) => !toBuy(i) && untrusted(i))],
      folded: items.filter((i) => !toBuy(i) && !untrusted(i)),
    };
  }

  function itemRow(item: Item) {
    return (
      <tr key={item.row.id} className="align-top">
        <td className="px-4 py-2">
          <span className="font-medium text-foreground">{item.row.name}</span>
          {item.isStandard && (
            <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs text-muted">{p.standardBadge}</span>
          )}
        </td>
        <td className="px-4 py-2 text-muted">{working(item)}</td>
        <td className="px-4 py-2">{buyCell(item)}</td>
      </tr>
    );
  }

  const columns = (
    <colgroup>
      <col className="w-[24%]" />
      <col className="w-[56%]" />
      <col className="w-[20%]" />
    </colgroup>
  );

  function section(kind: Kind, items: Item[]) {
    const { shown, folded } = split(items);
    return (
      <section className="flex flex-col gap-3 print:hidden" aria-labelledby={`purchasing-${kind}`}>
        <h2 id={`purchasing-${kind}`} className="text-lg font-semibold text-foreground">
          {p.sections[kind]}
        </h2>
        <div className="overflow-x-auto rounded border border-border">
          <table className="w-full table-fixed text-left text-sm">
            {columns}
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">{p.table.item}</th>
                <th className="px-4 py-2 font-medium">{p.table.working}</th>
                <th className="px-4 py-2 font-medium">{p.table.buy}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map(itemRow)}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-muted">
                    {items.length === 0 ? p.empty : p.list.empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {/* Native <details>, closed on every visit: nothing is remembered. */}
          {folded.length > 0 && (
            <details className="group border-t border-border">
              <summary className="flex cursor-pointer items-center gap-2 bg-surface px-4 py-3 text-sm font-medium text-foreground hover:bg-surface-hover [&::-webkit-details-marker]:hidden">
                <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
                {p.fold(folded.length)}
              </summary>
              <table className="w-full table-fixed text-left text-sm">
                {columns}
                <tbody className="divide-y divide-border border-t border-border">{folded.map(itemRow)}</tbody>
              </table>
            </details>
          )}
        </div>
      </section>
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-8 p-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-semibold text-foreground">{p.title}</h1>
        <p className="text-sm text-muted">{p.subtitle}</p>
      </div>

      {loadError && (
        <p className="text-sm text-danger md:hidden print:hidden">
          {p.couldntLoad}: {loadError}
        </p>
      )}

      {/* A phone gets three short steps; from md up, the table. Printing always
          takes the desk list, so the two cannot disagree on paper. */}
      <div className="md:hidden print:hidden">
        <PurchasingPhone
          items={[...medItems, ...dietItems].map(
            (i): PhoneItem => ({
              kind: i.kind,
              row: i.row,
              unitLabel: i.unitLabel,
              isStandard: i.isStandard,
              packUnit: i.pack?.unit ?? null,
              others: i.others,
              countedOn: i.row.countedAt ? formatDate(shelterDate(i.row.countedAt), locale) : null,
              leadDays: i.leadDays ?? 0,
            }),
          )}
          lines={lines}
          offAreas={offAreas}
          csv={csv}
          period={period}
          includeLead={includeLead}
          canCount={can(perms, "stock.count")}
        />
      </div>

      <div className="hidden flex-col gap-8 md:flex print:flex">
        {loadError && (
          <p className="text-sm text-danger print:hidden">
            {p.couldntLoad}: {loadError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <span className="text-sm font-medium text-muted">{p.period}</span>
          {PURCHASE_PERIOD_DAYS.map((n) => (
            <Link key={n} href={href(n, includeLead)} className={chip(n === period)} aria-current={n === period}>
              {periodLabel(n)}
            </Link>
          ))}
          <span className="mx-2 h-5 border-l border-border" />
          <Link href={href(period, !includeLead)} className={chip(includeLead)} aria-pressed={includeLead}>
            {p.leadToggle}
          </Link>
        </div>
        <p className="text-xs text-muted print:hidden">{p.leadHint}</p>

        {offAreas.length > 0 && (
          <p className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground print:hidden">
            {p.switchedOffNote(offAreas.join(" / "))}
          </p>
        )}

        {notCounted.length > 0 && (
          <p className="rounded border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-foreground print:hidden">
            {p.neverCountedBanner(notCounted.length)}{" "}
            {can(perms, "stock.count") && (
            <Link href="/stocktake" className="font-medium text-primary hover:underline">
              {p.stocktakeLink}
            </Link>
            )}
          </p>
        )}

        <section className="flex flex-col gap-3" aria-labelledby="purchasing-list">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="purchasing-list" className="text-lg font-semibold text-foreground">
              {p.list.title} — {periodLabel(period)}
            </h2>
            <div className="flex gap-2 print:hidden">
              <CsvDownloadButton
                csv={csv}
                filename={`purchasing-${period}-days.csv`}
                label={p.list.csv}
                disabled={lines.length === 0}
              />
              <PrintButton label={p.list.print} />
            </div>
          </div>
          {groups.length === 0 ? (
            <p className="text-sm text-muted">{p.list.empty}</p>
          ) : (
            groups.map((g) => (
              <div key={g.supplier ?? "none"} className="rounded border border-border p-3">
                <h3 className="mb-2 text-sm font-semibold text-foreground">{g.supplier ?? p.noSupplier}</h3>
                <ul className="flex flex-col gap-1 text-sm">
                  {g.lines.map((l) => (
                    <li key={`${l.kind}-${l.name}`} className="flex flex-wrap justify-between gap-2">
                      <span className="text-foreground">
                        {l.name}
                        {l.notCounted && <span className="ml-2 text-xs font-medium text-warning">{p.notCountedTag}</span>}
                      </span>
                      <span className="text-muted">
                        <span className="font-medium text-foreground">{p.qty(formatQuantity(l.quantity), l.unit)}</span>
                        {l.unit !== l.baseUnit && <> ({p.equals(formatQuantity(l.baseQuantity), l.baseUnit)})</>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
          <p className="text-xs text-muted print:hidden">{p.note}</p>
        </section>

        <div className="flex flex-col gap-6 print:hidden">
          <div>
            <h2 className="text-xl font-semibold text-foreground">{p.workingHeading}</h2>
            <p className="text-sm text-muted">{p.workingIntro}</p>
          </div>
          {section("medication", medItems)}
          {section("diet", dietItems)}
        </div>
      </div>
    </main>
  );
}
