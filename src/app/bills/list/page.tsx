import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { DateInput } from "@/components/DateInput";
import { ActionsBar, AdvancedFilters } from "@/components/FoldedBar";
import { FilterTags } from "@/components/FilterTags";
import { billDateText } from "@/lib/bills/date-precision";
import { formatBahtExact, formatDate } from "@/lib/format";
import { applyBillFilters, billLineEmbeds, parseBillFilters } from "@/lib/bills/list-filters";
import { allRows } from "@/lib/bills/export";
import { type SearchKind } from "@/lib/bills/list-search";
import { labelOr } from "@/lib/i18n/labels";
import { isStartAgain, mergeBills } from "@/lib/search/follow-up";
import { readSentence } from "./ask";
import { loadListExtras, searchHits, LIST_COLUMNS, type ListBill } from "./rows";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";
import { SupplierPicker } from "@/components/SupplierPicker";
import { can } from "@/lib/permissions/can";

/** How many of the newest bills are listed; the Excel file holds them all. */
const SHOWN = 50;

/**
 * /bills/list — every bill, one row each (#blrow t2). A row is a plain link to /bills/<id>, where the bill is read and acted on.
 * The whole page asks bills.all, the activity the bills policies, save_bill() and /bills/export ask; no control here needs more.
 */
export default async function BillListPage({ searchParams }: { searchParams: Promise<{ queue?: string; q?: string; why?: string; bill?: string; supplier?: string; from?: string; to?: string; undated?: string; min?: string; max?: string; animal?: string; words?: string; category?: string; page?: string; said?: string; next?: string; prev?: string }> }) {
  const query = await searchParams;
  // Addresses saved before each bill had a page (#blrow) named the bill on the list.
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query.bill ?? "")) redirect(`/bills/${query.bill}`);
  const { supabase, perms } = await requirePermission("bills.all");
  const { t, locale, region } = await getT();
  const b = t.bills.entry;

  // #bfind: filters ride in the address and are applied in the query, so the count and the paging cover every match.
  const filters = parseBillFilters(query);
  const { queueOnly, why, supplier: fSupplier, from: fFrom, to: fTo, undated: fUndated, min: fMin, max: fMax, animal: fAnimal, words: fWords, category: fCategory } = filters;
  const pageNo = Math.max(1, Math.min(10000, Number.parseInt(query.page ?? "1", 10) || 1));
  const rangeFrom = (pageNo - 1) * SHOWN;
  const filtered = !!(fSupplier || fFrom || fTo || fMin || fMax || fAnimal || fWords || fCategory);
  // One box: invoice number, supplier, animal, category or words on a line. `words` (More filters) narrows to line words alone.
  const typed = (query.q ?? "").trim().slice(0, 200);
  // #onebx t3: the sentence the filters came from, kept so what was not understood stays said.
  const said = (query.said ?? "").trim().slice(0, 200);
  // #onebx t9: "start again" empties the list's filters; a sentence typed over a filtered list (next=1) narrows it.
  if (isStartAgain(typed)) redirect("/bills/list");
  const prev = (query.prev ?? "").trim().slice(0, 60);
  const follow = query.next === "1" && !!typed && typed !== prev;
  // Waited for up front only when a sentence, a search or the category filter needs the categories before the bills
  // can be asked for; the plain list reads both at once (#slwpg).
  const kindsRead = Promise.resolve(supabase.from("bill_kinds").select("id, parent_id, label, labels").order("sort").returns<SearchKind[]>());
  let kinds: SearchKind[] = typed || said || fCategory || fWords ? ((await kindsRead).data ?? []) : [];

  // #onebx t3: a sentence only sets the filters below; a plain name or number is searched as it is.
  let search = typed.slice(0, 60);
  let unread: string[] = [];
  let askError: string | null = null;
  let asked: URLSearchParams | null = null;
  try {
    // With said= and no next=, the address already holds the filters, and q is the name search a follow-up kept.
    const landed = !!said && !query.next;
    const sentence = landed ? said : typed;
    const read = sentence ? await readSentence(supabase, kinds, sentence, landed || follow) : null;
    if (landed) {
      search = typed;
      if (read?.sentence) unread = read.unread;
    } else if (read && !read.sentence) search = typed ? read.term.slice(0, 60) : "";
    else if (read && read.sentence && typed === prev) search = prev;
    else if (read && read.sentence) {
      const id = (kind: string) => read.found.find((f) => f.kind === kind)?.id;
      const fresh = { from: read.from, to: read.to, min: read.min, max: read.max, category: id("category"), supplier: id("supplier"), animal: id("animal") };
      const next = follow ? mergeBills({ from: fFrom, to: fTo, min: fMin, max: fMax, category: fCategory, supplier: fSupplier, animal: fAnimal }, fresh) : fresh;
      asked = new URLSearchParams({ said: typed });
      for (const [k, v] of Object.entries({ ...next, q: follow ? prev : "", words: follow ? fWords : "", undated: follow && fUndated ? "1" : "", why, queue: queueOnly ? "1" : "" })) if (v) asked.set(k, v);
    }
  } catch (e) {
    askError = await dbErrorText("bills.list", e);
  }
  if (asked) redirect(`/bills/list?${asked}`);

  /** Every filter but the search text, on whichever columns the caller needs. */
  const filteredBills = (columns: string, count?: "exact") =>
    applyBillFilters(
      supabase
        .from("bills")
        .select(columns + billLineEmbeds(filters), count ? { count } : undefined)
        .order("bill_date", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .order("id"),
      filters,
      kinds,
    );

  let bills: ListBill[] = [];
  let total = 0;
  let billsError: string | null = null;
  if (search || fWords) {
    // #bslow: matching ids first, then only this page's rows, so no address carries thousands of ids and no line is joined to every bill.
    try {
      const matches = await searchHits(supabase, kinds, search, fWords);
      const all = await allRows<{ id: string; invoice_number: string | null; supplier_id: string | null }>((from, to) => filteredBills("id, invoice_number, supplier_id").range(from, to));
      const found = all.filter(matches);
      total = found.length;
      const ids = found.slice(rangeFrom, rangeFrom + SHOWN).map((x) => x.id);
      if (ids.length) {
        const rows = await supabase.from("bills").select(LIST_COLUMNS).in("id", ids).returns<ListBill[]>();
        if (rows.error) billsError = await dbErrorText("bills.list", rows.error);
        const byId = new Map((rows.data ?? []).map((x) => [x.id, x]));
        bills = ids.flatMap((id) => byId.get(id) ?? []);
      }
    } catch (e) {
      billsError = await dbErrorText("bills.list", e);
    }
  } else {
    const [result, read] = await Promise.all([filteredBills(LIST_COLUMNS, "exact").range(rangeFrom, rangeFrom + SHOWN - 1).returns<ListBill[]>(), kindsRead]);
    kinds = read.data ?? [];
    bills = result.data ?? [];
    total = result.count ?? bills.length;
    billsError = await dbErrorTextOrNull("bills.list", result.error);
  }
  const kindsResult = await kindsRead;
  const pageHref = (p: number, without: string[] = []) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: search, said, why: why ?? "", queue: queueOnly ? "1" : "", supplier: fSupplier, from: fFrom, to: fTo, undated: fUndated && (fFrom || fTo) ? "1" : "", min: fMin, max: fMax, animal: fAnimal, words: fWords, category: fCategory })) if (v && !without.includes(k)) u.set(k, v);
    if (p > 1) u.set("page", String(p));
    const qs = u.toString();
    return qs ? `/bills/list?${qs}` : "/bills/list";
  };
  const { suppliers, residents, kindName, supplierName, hasReceipt, hasSlip, error } = await loadListExtras(supabase, bills, locale);
  // The list's own query string, so the bill page's "back" link returns to the same filters.
  const here = pageHref(pageNo).split("?")[1] ?? "";

  const loadError = await dbErrorTextOrNull("bills.list", askError ?? billsError ?? kindsResult.error ?? error);
  const categoryName = (k: SearchKind) => labelOr(k.labels, "label", locale, k.label);
  const categories = kinds
    .filter((k) => !k.parent_id)
    .flatMap((top) => [{ id: top.id, name: categoryName(top) }, ...kinds.filter((k) => k.parent_id === top.id).map((k) => ({ id: k.id, name: `${categoryName(top)} › ${categoryName(k)}` }))]);

  // #onebx t3: what is narrowing the list, each part with a link that takes it off.
  const day = (d: string) => formatDate(d, locale);
  const money = (n: number) => formatBahtExact(n, locale, region.currencyCode);
  const chips: { label: string; drop: string[] }[] = [];
  const narrowing = !!(search || said || filtered || why || queueOnly);
  if (fCategory) chips.push({ label: categories.find((x) => x.id === fCategory)?.name ?? b.filterCategory, drop: ["category"] });
  if (fSupplier) chips.push({ label: supplierName.get(fSupplier) ?? b.filterSupplier, drop: ["supplier"] });
  if (fAnimal) chips.push({ label: residents.find((x) => x.id === fAnimal)?.name ?? b.filterAnimal, drop: ["animal"] });
  if (fFrom || fTo) chips.push({ label: fFrom && fTo ? (fFrom === fTo ? day(fFrom) : `${day(fFrom)} – ${day(fTo)}`) : fFrom ? b.chipFrom(day(fFrom)) : b.chipUntil(day(fTo)), drop: ["from", "to", "undated"] });
  // Both ends of the filter are included, so "over 1,000" is held as 1000.01 and "under" as .99.
  const satang = (v: string) => Math.round(Number(v) * 100);
  if (fMin) chips.push({ label: satang(fMin) % 100 === 1 ? b.chipOver(money((satang(fMin) - 1) / 100)) : b.chipAtLeast(money(Number(fMin))), drop: ["min"] });
  if (fMax) chips.push({ label: satang(fMax) % 100 === 99 ? b.chipUnder(money((satang(fMax) + 1) / 100)) : b.chipAtMost(money(Number(fMax))), drop: ["max"] });
  if (fWords) chips.push({ label: fWords, drop: ["words"] });
  if (search && (chips.length > 0 || said)) chips.unshift({ label: `“${search}”`, drop: ["q"] });
  if (queueOnly) chips.push({ label: t.bills.general.queueFilter, drop: ["queue"] });
  if (why) chips.push({ label: why === "any" ? t.bills.general.whyFilterAny : why === "history" ? t.bills.general.whyFilterHistory : t.bills.general.whyFilterDeclared, drop: ["why"] });

  // #onebx t12: the file holds the bills being shown (every page of them), not every bill.
  const exportHref = `/bills/export?list=bills${pageHref(1).replace(/^\/bills\/list\??/, "&").replace(/&$/, "")}`;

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
      {/* Not keyed itself, so the bar stays open when a pill inside it is pressed; the fields are, to follow the address. */}
      <form method="get" action="/bills/list" role="search" className="flex flex-col gap-3">
        <div key={pageHref(1)} className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-0 flex-1 basis-56 flex-col gap-1 text-sm font-medium text-muted">
            {b.findByInvoice}
            <input type="search" name="q" defaultValue={typed} placeholder={narrowing ? b.followHint : b.searchHint} className="w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40" />
          </label>
          <button type="submit" className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">{b.findButton}</button>
          {(search || said || filtered) && <Link href="/bills/list" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">{b.findClear}</Link>}
        </div>
        {why && <input type="hidden" name="why" value={why} />}
        {queueOnly && <input type="hidden" name="queue" value="1" />}
        {narrowing && <input type="hidden" name="next" value="1" />}
        {narrowing && search && <input type="hidden" name="prev" value={search} />}
        </div>
        <AdvancedFilters label={t.common.advancedFilters} badge={chips.length > 0 ? t.common.filtersOn(chips.length) : null}>
          <div key={pageHref(1)}>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-0 max-w-full flex-col gap-1 text-sm font-medium text-muted">
              {b.filterCategory}
              <select name="category" defaultValue={fCategory} className="w-full max-w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground">
                <option value="">{b.filterAnyCategory}</option>
                {categories.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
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
            <div className="flex w-64 min-w-0 max-w-full flex-col gap-1 text-sm font-medium text-muted">
              {b.filterSupplier}
              <SupplierPicker name="supplier" label={b.filterSupplier} emptyLabel={b.filterAnySupplier} suppliers={suppliers} defaultValue={fSupplier} canStar={can(perms, "suppliers.directory", "edit")} className="rounded border border-border bg-background px-3 py-2 text-sm text-foreground" />
            </div>
            <label className="flex min-w-0 max-w-full flex-col gap-1 text-sm font-medium text-muted">
              {b.filterAnimal}
              <select name="animal" defaultValue={fAnimal} className="w-full max-w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground">
                <option value="">{b.filterAnyAnimal}</option>
                {residents.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <label className="flex min-w-0 basis-48 flex-col gap-1 text-sm font-medium text-muted">
              {b.filterWords}
              <input name="words" defaultValue={fWords} className="w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground" />
            </label>
          </div>
          </div>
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
          </div>
        </AdvancedFilters>
      </form>
      <FilterTags
        note={said ? b.youAsked(said) : null}
        label={t.common.showing}
        tags={chips.map((c) => ({ key: c.drop[0], label: c.label, href: pageHref(1, c.drop), removeLabel: t.common.removeFilter(c.label) }))}
        warning={unread.length > 0 ? b.notUnderstood(unread.map((u) => `“${u}”`).join(", ")) : null}
      />
      <ActionsBar label={t.common.actionsBar}>
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:flex lg:flex-wrap lg:justify-end [&>a]:min-w-0 [&>a]:justify-center [&>a]:text-center">
          {/* A file download from a route handler: a plain link, not client routing. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- /bills/export is a file route; the rule reads it as /bills/[id] */}
          <a href={exportHref} className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
            {t.management.expenses.download}
          </a>
          <Link href="/awaiting-documents?type=bills" className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
            {t.awaitingDocs.title}
          </Link>
          <Link href="/bills/new" className="inline-flex min-h-11 items-center rounded border border-primary px-4 text-sm font-medium text-primary hover:bg-surface-hover">{b.addForVisit}</Link>
        </div>
      </ActionsBar>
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
                    {x.voided_at && <span className="rounded-full border border-border px-2 text-xs text-muted">{t.bills.correct.voidedBadge}</span>}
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
