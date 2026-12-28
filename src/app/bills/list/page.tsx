import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { DateInput } from "@/components/DateInput";
import { billDateText } from "@/lib/bills/date-precision";
import { formatBahtExact } from "@/lib/format";
import { localLabel } from "@/lib/translations/labels";
import { loadListExtras, LIST_COLUMNS, type ListBill } from "./rows";

/** How many of the newest bills are listed; the Excel file holds them all. */
const SHOWN = 50;

/**
 * /bills/list — every bill, one row each (#blrow t2). A row is a plain link to /bills/<id>, where the bill is read and acted on.
 * The whole page asks bills.all, the activity the bills policies, save_bill() and /bills/export ask; no control here needs more.
 */
export default async function BillListPage({ searchParams }: { searchParams: Promise<{ queue?: string; q?: string; why?: string; bill?: string; supplier?: string; from?: string; to?: string; undated?: string; min?: string; max?: string; animal?: string; words?: string; page?: string }> }) {
  const query = await searchParams;
  // Addresses saved before each bill had a page (#blrow) named the bill on the list.
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query.bill ?? "")) redirect(`/bills/${query.bill}`);
  const queueOnly = query.queue === "1";
  // Bills with a reason for having no invoice (migration 0580): "any", the imported ones, or the declared ones. Filtered in the query, so the 50-row limit applies to the matches.
  const why = query.why === "any" || query.why === "history" || query.why === "declared" ? query.why : null;
  const { supabase, perms } = await requirePermission("bills.all");
  const { t, locale, region } = await getT();
  const b = t.bills.entry;

  // #bfind: filters ride in the address and are applied in the query, so the count and the paging cover every match.
  const isUuid = (v: string | undefined) => !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
  const isDay = (v: string | undefined) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const isMoney = (v: string | undefined) => !!v && /^\d+(\.\d{1,2})?$/.test(v);
  const fSupplier = isUuid(query.supplier) ? query.supplier! : "";
  const fFrom = isDay(query.from) ? query.from! : "";
  const fTo = isDay(query.to) ? query.to! : "";
  const fUndated = query.undated === "1";
  const fMin = isMoney(query.min) ? query.min! : "";
  const fMax = isMoney(query.max) ? query.max! : "";
  const fAnimal = isUuid(query.animal) ? query.animal! : "";
  const fWords = (query.words ?? "").trim().slice(0, 60);
  const pageNo = Math.max(1, Math.min(10000, Number.parseInt(query.page ?? "1", 10) || 1));
  const rangeFrom = (pageNo - 1) * SHOWN;
  const filtered = !!(fSupplier || fFrom || fTo || fMin || fMax || fAnimal || fWords);
  // A line filter needs its own inner embed of the lines (a bill with no matching line drops out), apart from the lines that are drawn.
  const lineEmbeds = (fAnimal ? ", hit_animal:bill_lines!bill_lines_bill_fkey!inner(id)" : "") + "";
  let billsQuery = supabase
    .from("bills")
    .select(
      LIST_COLUMNS + lineEmbeds,
      { count: "exact" },
    )
    .order("bill_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(rangeFrom, rangeFrom + SHOWN - 1);
  if (fSupplier) billsQuery = billsQuery.eq("supplier_id", fSupplier);
  if (fFrom) billsQuery = billsQuery.gte("bill_date", fFrom);
  if (fTo) billsQuery = billsQuery.lte("bill_date", fTo);
  if (fMin) billsQuery = billsQuery.gte("amount", fMin);
  if (fMax) billsQuery = billsQuery.lte("amount", fMax);
  if (fAnimal) billsQuery = billsQuery.eq("hit_animal.resident_id", fAnimal);
  if (fWords) {
    // Words: find the matching lines first (bounded), then the bills they belong to, so the bills query never joins every line (#bslow t1).
    const { data: hits } = await supabase.from("bill_lines").select("bill_id").ilike("description", `%${fWords.replace(/[\\%_]/g, (c) => "\\" + c)}%`).limit(2000).returns<{ bill_id: string }[]>();
    billsQuery = billsQuery.in("id", [...new Set((hits ?? []).map((h) => h.bill_id))]);
  }
  // Find a bill by the number on the supplier's own paper: partial, either case, spaces trimmed. bills is already limited to what this login may read.
  const search = (query.q ?? "").trim().slice(0, 60);
  if (search) billsQuery = billsQuery.ilike("invoice_number", `%${search.replace(/[\\%_]/g, (c) => "\\" + c)}%`);
  if (why === "any") billsQuery = billsQuery.not("no_invoice_reason", "is", null);
  if (why === "history") billsQuery = billsQuery.eq("no_invoice_reason", "history");
  if (why === "declared") billsQuery = billsQuery.in("no_invoice_reason", ["lost", "damaged", "never_issued"]);
  if (queueOnly) billsQuery = billsQuery.is("supplier_id", null).eq("no_name_on_receipt", false).is("voided_at", null);

  const billsResult = await billsQuery.returns<ListBill[]>();
  const bills = billsResult.data ?? [];
  const total = billsResult.count ?? bills.length;
  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: search, why: why ?? "", queue: queueOnly ? "1" : "", supplier: fSupplier, from: fFrom, to: fTo, undated: fUndated && (fFrom || fTo) ? "1" : "", min: fMin, max: fMax, animal: fAnimal, words: fWords })) if (v) u.set(k, v);
    if (p > 1) u.set("page", String(p));
    const qs = u.toString();
    return qs ? `/bills/list?${qs}` : "/bills/list";
  };
  const { suppliers, residents, kindName, supplierName, hasReceipt, hasSlip, error } = await loadListExtras(supabase, bills, locale);
  // The list's own query string, so the bill page's "back" link returns to the same filters.
  const here = pageHref(pageNo).split("?")[1] ?? "";

  const loadError = billsResult.error?.message ?? error;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{b.title}</h1>
        <p className="text-sm text-muted">{b.subtitle}</p>
      </div>
      {loadError && <p className="text-sm text-danger">{loadError}</p>}
      <Link href="/bills" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
        {t.bills.general.backToBills}
      </Link>
      <Link href="/bills/new" className="inline-flex min-h-11 w-fit items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">{b.addForVisit}</Link>
      <form method="get" action="/bills/list" role="search" className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-1 basis-56 flex-col gap-1 text-sm font-medium text-muted">
          {b.findByInvoice}
          <input name="q" defaultValue={search} placeholder={b.invoiceNumberHint} className="w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40" />
        </label>
        {why && <input type="hidden" name="why" value={why} />}
        {queueOnly && <input type="hidden" name="queue" value="1" />}
        {([["from", b.filterFrom, fFrom], ["to", b.filterTo, fTo]] as const).map(([n, label, v]) => (
          <label key={n} className="flex flex-col gap-1 text-sm font-medium text-muted">
            {label}
            <DateInput name={n} defaultValue={v} className="rounded border border-border bg-background px-3 py-2 text-sm text-foreground" />
          </label>
        ))}
        <label className="flex min-h-11 items-center gap-2 self-end text-sm font-medium text-muted">
          <input type="checkbox" name="undated" value="1" defaultChecked={fUndated} />
          {b.filterUndated}
        </label>
        {([["min", b.filterMin, fMin], ["max", b.filterMax, fMax]] as const).map(([n, label, v]) => (
          <label key={n} className="flex w-36 flex-col gap-1 text-sm font-medium text-muted">
            {label}
            <input type="number" min="0" step="0.01" name={n} defaultValue={v} className="rounded border border-border bg-background px-3 py-2 text-sm text-foreground" />
          </label>
        ))}
        <label className="flex min-w-0 max-w-full flex-col gap-1 text-sm font-medium text-muted">
          {b.filterSupplier}
          <select name="supplier" defaultValue={fSupplier} className="w-full max-w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground">
            <option value="">{b.filterAnySupplier}</option>
            {suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label className="flex min-w-0 max-w-full flex-col gap-1 text-sm font-medium text-muted">
          {b.filterAnimal}
          <select name="animal" defaultValue={fAnimal} className="w-full max-w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground">
            <option value="">{b.filterAnyAnimal}</option>
            {residents.map((x) => <option key={x.id} value={x.id}>{localLabel(locale, x.name, x.thai_name)}</option>)}
          </select>
        </label>
        <label className="flex min-w-0 basis-48 flex-col gap-1 text-sm font-medium text-muted">
          {b.filterWords}
          <input name="words" defaultValue={fWords} className="w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground" />
        </label>
        <button type="submit" className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">{b.findButton}</button>
        {(search || filtered) && <Link href="/bills/list" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">{b.findClear}</Link>}
      </form>
      <div className="flex flex-wrap gap-2" role="group">
        <Link href="/bills/list" aria-current={!queueOnly && !why} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${!queueOnly && !why ? "border-primary text-primary" : "border-border text-muted"}`}>
          {t.bills.general.queueAll}
        </Link>
        <Link href="/bills/list?queue=1" aria-current={queueOnly} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${queueOnly ? "border-primary text-primary" : "border-border text-muted"}`}>
          {t.bills.general.queueFilter}
        </Link>
        {(["any", "history", "declared"] as const).map((w) => (
          <Link key={w} href={`/bills/list?why=${w}`} aria-current={why === w} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${why === w ? "border-primary text-primary" : "border-border text-muted"}`}>
            {w === "any" ? t.bills.general.whyFilterAny : w === "history" ? t.bills.general.whyFilterHistory : t.bills.general.whyFilterDeclared}
          </Link>
        ))}
        <Link href="/awaiting-documents?type=bills" className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
          {t.awaitingDocs.title}
        </Link>
        {/* A file download from a route handler: a plain link, not client routing. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- /bills/export is a file route; the rule reads it as /bills/[id] */}
        <a href="/bills/export?list=bills" className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
          {t.management.expenses.download}
        </a>
      </div>
      {total > 0 && <p role="status" className="text-sm text-muted">{b.matchCount(total, rangeFrom + 1, Math.min(total, rangeFrom + SHOWN))}</p>}
      {bills.length === 0 ? (
        <p className="text-sm text-muted">{search ? b.findNone : filtered ? b.filterNone : queueOnly ? t.bills.general.queueNone : why ? t.bills.general.whyNone : b.none}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {bills.map((x) => {
            const lines = [...x.bill_lines].sort((m, n) => m.position - n.position);
            const first = lines[0];
            const what = first ? (first.is_unallocated ? b.unallocatedName : (kindName.get(first.kind_id) ?? "")) : "";
            const who = x.supplier_id ? (supplierName.get(x.supplier_id) ?? b.noSupplier) : x.no_name_on_receipt ? t.bills.page.noNameOnReceipt : b.noSupplier;
            return (
              <li key={x.id}>
                <Link
                  href={`/bills/${x.id}${here ? `?back=${encodeURIComponent(here)}` : ""}`}
                  className={`grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 px-3 py-2 text-sm hover:bg-surface-hover lg:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)_13rem_8rem] ${x.voided_at ? "text-muted" : "text-foreground"}`}
                >
                  <span className="order-3 col-span-2 text-xs text-muted lg:order-1 lg:col-span-1 lg:text-sm">{billDateText(x, locale, t.bills.page.dateUnreadable)}</span>
                  <span className="order-1 min-w-0 break-words font-medium lg:order-2">{who}</span>
                  <span className="order-4 col-span-2 min-w-0 break-words text-xs text-muted lg:order-3 lg:col-span-1 lg:text-sm">
                    {what}
                    {lines.length > 1 ? ` ${b.rowMore(lines.length - 1)}` : ""}
                  </span>
                  <span className="order-5 col-span-2 flex flex-wrap gap-1 lg:order-4 lg:col-span-1">
                    {x.voided_at && <span className="rounded-full border border-danger px-2 text-xs text-danger">{t.bills.correct.voidedBadge}</span>}
                    {!x.is_closing_entry && !hasReceipt.has(x.id) && <span className="rounded-full border border-border px-2 text-xs text-muted">{b.rowNoReceipt}</span>}
                    {hasSlip.has(x.id) && <span className="rounded-full border border-border px-2 text-xs text-muted">{b.rowSlip}</span>}
                  </span>
                  <span className={`order-2 text-right font-medium tabular-nums lg:order-5 ${x.voided_at ? "line-through" : ""}`}>{formatBahtExact(Number(x.amount), locale, region.currencyCode)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {(pageNo > 1 || rangeFrom + SHOWN < total) && (
        <nav className="flex gap-3" aria-label={b.pageNext}>
          {pageNo > 1 && <Link href={pageHref(pageNo - 1)} className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">{b.pagePrev}</Link>}
          {rangeFrom + SHOWN < total && <Link href={pageHref(pageNo + 1)} className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">{b.pageNext}</Link>}
        </nav>
      )}
    </main>
  );
}
