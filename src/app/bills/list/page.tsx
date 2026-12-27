import Link from "@/components/Link";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { formatBahtExact, formatDate } from "@/lib/format";
import { billDateText, dateInputValue, type DatePrecision } from "@/lib/bills/date-precision";
import { payerKey, payerOfColumns } from "@/lib/bills/payer";
import { driveImageUrl } from "@/lib/google/drive-client";
import { loadBillFormOptions } from "@/lib/bills/form-options";
import { loadBillPhotos } from "@/lib/bills/photos";
import { heldPagesByBill } from "@/lib/bills/held-pages";
import { photoStorage } from "@/lib/google/photo-storage";
import { BillPhotosSection, type BillPhoto } from "@/components/BillPhotosSection";
import { DateInput } from "@/components/DateInput";
import { BillForm } from "./BillForm";
import { BillActions } from "./BillActions";
import { BillOptionsProvider } from "./BillOptions";
import { DeclareNoInvoice, UndoNoInvoice } from "./NoInvoice";
import type { BillInput } from "./actions";

type Line = {
  id: string;
  position: number;
  kind_id: string;
  description: string | null;
  amount: number | string | null;
  vat_applicable: boolean;
  vat_amount: number | string | null;
  vat_is_typed: boolean;
  is_unallocated: boolean;
  premises_id: string | null;
  account_id: string | null;
  covers_month: string | null;
  stock_receipt_id: string | null;
  maintenance_id: string | null;
  resident_id: string | null;
  clinic_visit_id: string | null;
  deposit_bill_id: string | null;
};
type Bill = {
  id: string;
  supplier_id: string | null;
  supplier_location_id: string | null;
  no_name_on_receipt: boolean;
  is_closing_entry: boolean;
  bill_date: string | null;
  bill_period: string | null;
  date_precision: string;
  amount: number | string;
  vat_amount: number | string | null;
  note: string | null;
  invoice_number: string | null;
  voided_at: string | null;
  void_reason: string | null;
  duplicate_of: string | null;
  correction_reason: string | null;
  paid_by_contact_id: string | null;
  paid_by_user_id: string | null;
  no_invoice_reason: string | null;
  no_invoice_declared_by: string | null;
  no_invoice_declared_at: string | null;
  no_invoice_note: string | null;
  bill_lines: Line[];
};
type Reading = { bill_line_id: string; opening_reading: number | null; closing_reading: number | null; units_used: number | null; unit_label: string | null; unit_rate: number | null };

/** How many of the newest bills are listed; the Excel file holds them all. */
const SHOWN = 50;
const text = (v: number | string | null | undefined) => (v == null ? "" : String(v));

/**
 * /bills/list — the one bill screen (#bdsln step 2): every type of bill is entered here with typed lines, and listed here.
 * The whole page asks bills.all, the activity the bills policies and save_bill() ask; Change and Void also ask bills.correct.
 */
export default async function BillListPage({ searchParams }: { searchParams: Promise<{ queue?: string; q?: string; why?: string; bill?: string; supplier?: string; from?: string; to?: string; undated?: string; min?: string; max?: string; animal?: string; words?: string; page?: string }> }) {
  const query = await searchParams;
  const queueOnly = query.queue === "1";
  // Bills with a reason for having no invoice (migration 0580): "any", the imported ones, or the declared ones. Filtered in the query, so the 50-row limit applies to the matches.
  const why = query.why === "any" || query.why === "history" || query.why === "declared" ? query.why : null;
  const { supabase, perms } = await requirePermission("bills.all");
  const { t, locale, region } = await getT();
  const b = t.bills.entry;
  const canCorrect = can(perms, "bills.correct");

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
      "id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, bill_period, date_precision, amount, vat_amount, note, invoice_number, voided_at, void_reason, duplicate_of, correction_reason, is_closing_entry, paid_by_contact_id, paid_by_user_id, no_invoice_reason, no_invoice_declared_by, no_invoice_declared_at, no_invoice_note, bill_lines!bill_lines_bill_fkey(id, position, kind_id, description, amount, vat_applicable, vat_amount, vat_is_typed, is_unallocated, premises_id, account_id, covers_month, stock_receipt_id, maintenance_id, resident_id, clinic_visit_id, deposit_bill_id)" + lineEmbeds,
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

  const billsResult = await billsQuery.returns<Bill[]>();
  const bills = billsResult.data ?? [];
  const total = billsResult.count ?? bills.length;
  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: search, why: why ?? "", queue: queueOnly ? "1" : "", supplier: fSupplier, from: fFrom, to: fTo, undated: fUndated && (fFrom || fTo) ? "1" : "", min: fMin, max: fMax, animal: fAnimal, words: fWords })) if (v) u.set(k, v);
    if (p > 1) u.set("page", String(p));
    const qs = u.toString();
    return qs ? `/bills/list?${qs}` : "/bills/list";
  };
  // A link from the missing-documents list names one bill (?bill=). An old bill is not among the newest ones listed, so read it alone and put it first: the button never lands on a page without its bill. Same policies, so a bill this login may not read stays absent.
  const wanted = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query.bill ?? "") ? query.bill : undefined;
  if (wanted && !bills.some((x) => x.id === wanted)) {
    const { data: one } = await supabase.from("bills").select("*, bill_lines!bill_lines_bill_fkey(*)").eq("id", wanted).returns<Bill[]>();
    if (one?.[0]) bills.unshift(one[0]);
  }
  // Visits: the newest few hundred plus those the listed bills name (#bslow t9).
  const form = await loadBillFormOptions(supabase, perms, locale, bills.flatMap((x) => x.bill_lines.map((l) => l.clinic_visit_id).filter((v): v is string => !!v)));
  const options = form.options;
  const suppliers = options.suppliers;
  const residents = options.residents;

  const lineIds = bills.flatMap((x) => x.bill_lines.filter((l) => l.account_id).map((l) => l.id));
  const readingsResult = lineIds.length
    ? await supabase.from("meter_readings").select("bill_line_id, opening_reading, closing_reading, units_used, unit_label, unit_rate").in("bill_line_id", lineIds).returns<Reading[]>()
    : { data: [] as Reading[], error: null };
  const reading = new Map((readingsResult.data ?? []).map((r) => [r.bill_line_id, r]));

  const photos = new Map<string, BillPhoto[]>();
  const slips = new Map<string, BillPhoto[]>();
  let photoError: string | null = null;
  if (bills.length > 0) {
    const { data, error } = await supabase
      .from("attachments")
      .select("id, owner_id, drive_file_id, file_name, purpose")
      .eq("owner_type", "bill")
      .in("owner_id", bills.map((x) => x.id))
      .order("uploaded_at", { ascending: true })
      .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null; purpose: string }[]>();
    if (error) photoError = error.message;
    for (const a of data ?? []) {
      // A payment slip (0542) is proof the money left, not the tax receipt: it is listed apart and never counts as a page.
      if (a.purpose === "payment_slip") {
        slips.set(a.owner_id, [...(slips.get(a.owner_id) ?? []), { id: a.id, url: driveImageUrl(a.drive_file_id), name: a.file_name ?? "", isPdf: /\.pdf$/i.test(a.file_name ?? "") }]);
        continue;
      }
      photos.set(a.owner_id, [...(photos.get(a.owner_id) ?? []), { id: a.id, url: driveImageUrl(a.drive_file_id), name: a.file_name ?? "", isPdf: /\.pdf$/i.test(a.file_name ?? "") }]);
    }
  }

  // #bphfl t1: a bill with no pages of its own shows the invoice filed on the vet visit its lines name, read the way the
  // visit page reads it (loadBillPhotos). Nothing is moved or copied; what the login may see of a visit's attachments is
  // still the database's to decide. expense_report (0539) falls through the same way.
  const visitPhotos = new Map<string, BillPhoto[]>();
  const visitIdsOf = (x: Bill) => [...new Set(x.bill_lines.map((l) => l.clinic_visit_id).filter((v): v is string => !!v))];
  const needVisit = bills.filter((x) => !photos.has(x.id) && visitIdsOf(x).length > 0);
  if (needVisit.length > 0) {
    try {
      const byVisit = await loadBillPhotos(supabase, "clinic_visit", [...new Set(needVisit.flatMap(visitIdsOf))]);
      for (const x of needVisit) {
        const list = visitIdsOf(x).flatMap((v) => byVisit.get(v) ?? []);
        if (list.length > 0) visitPhotos.set(x.id, list);
      }
    } catch (e) {
      photoError = e instanceof Error ? e.message : String(e);
    }
  }
  // Pages kept while Drive is disconnected (0586), on every bill drawn, those with pages already included (#nodoc t52). Not asked at all while storage works.
  const { usable, unknown: storageUnknown } = await photoStorage();
  const storageUsable = usable && !storageUnknown; // a slow Drive answer is unknown, so held pages are still asked (#nodoc t53)
  const heldOn = await heldPagesByBill(bills.map((x) => x.id), storageUsable, async (id) => (await supabase.rpc("record_files_waiting", { p_owner_type: "bill", p_owner_id: id })).data as number | null);
  const pagesText = (x: Bill) =>
    x.is_closing_entry
      ? t.management.expenses.closingEntry
      : photos.has(x.id)
      ? t.bills.general.pages(photos.get(x.id)!.length)
      : visitPhotos.has(x.id)
        ? t.bills.general.pagesOnVisit(visitPhotos.get(x.id)!.length)
        : t.bills.general.noPages;

  // Which of these bills a standing remittance has repaid, and when (0553). Readable with bills.all.
  const repaidResult = bills.length
    ? await supabase.from("bill_remittance_bills").select("bill_id, bill_remittances!inner(paid_on)").eq("undone", false).in("bill_id", bills.map((x) => x.id)).returns<{ bill_id: string; bill_remittances: { paid_on: string } }[]>()
    : { data: [] as { bill_id: string; bill_remittances: { paid_on: string } }[], error: null };
  const repaidOn = new Map((repaidResult.data ?? []).map((r) => [r.bill_id, r.bill_remittances.paid_on]));
  const payeeName = new Map(options.payees.map((p) => [payerKey(p.kind, p.id), p.name]));
  // history reads as an imported bill; the others as somebody's declaration, with who and when.
  const reasonText = (x: Bill) => {
    if (x.no_invoice_reason === "history") return t.bills.correct.noInvoiceHistory;
    const c = t.bills.correct;
    const why = x.no_invoice_reason === "lost" ? c.reasonLost : x.no_invoice_reason === "damaged" ? c.reasonDamaged : c.reasonNeverIssued;
    return c.noInvoiceDeclared(why, payeeName.get(payerKey("user", x.no_invoice_declared_by)) ?? "", x.no_invoice_declared_at ? formatDate(x.no_invoice_declared_at, locale) : "");
  };
  const payerText = (x: Bill) => {
    const name = payeeName.get(payerOfColumns(x.paid_by_contact_id, x.paid_by_user_id));
    if (!name) return null;
    const on = repaidOn.get(x.id);
    return on ? t.repayPeople.paidByRepaid(name, formatDate(on, locale)) : t.repayPeople.paidByOwed(name);
  };

  const kindName = new Map(options.kinds.map((k) => [k.id, k.label]));
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
  const placeName = new Map(options.places.map((p) => [p.id, p.name]));
  const residentName = new Map(residents.map((r) => [r.id, r.name]));
  const nameOf = (x: Bill) => (x.supplier_id ? (supplierName.get(x.supplier_id) ?? b.noSupplier) : x.no_name_on_receipt ? t.bills.page.noNameOnReceipt : b.noSupplier);
  const labelOf = (x: Bill) => [nameOf(x), formatBahtExact(Number(x.amount), locale, region.currencyCode), billDateText(x, locale, t.bills.page.dateUnreadable)].join(" · ");
  const byId = new Map(bills.map((x) => [x.id, x]));

  const inputOf = (x: Bill): BillInput => ({
    id: x.id,
    supplierId: x.supplier_id ?? "",
    supplierLocationId: x.supplier_location_id ?? "",
    noName: x.no_name_on_receipt,
    date: dateInputValue(x),
    precision: x.date_precision as DatePrecision,
    amount: String(x.amount),
    vat: text(x.vat_amount),
    note: x.note ?? "",
    invoiceNumber: x.invoice_number ?? "",
    reason: "",
    payer: payerOfColumns(x.paid_by_contact_id, x.paid_by_user_id),
    lines: [...x.bill_lines]
      .sort((p, q) => p.position - q.position)
      .map((l) => {
        const r = reading.get(l.id);
        return {
          // The unallocated line is worked out again on every save; only what was said about its VAT travels.
          unallocated: l.is_unallocated,
          kindId: l.kind_id,
          description: l.description ?? "",
          amount: text(l.amount),
          vatApplicable: l.vat_applicable,
          vatTyped: l.vat_is_typed ? text(l.vat_amount) : "",
          premisesId: l.premises_id ?? "",
          accountId: l.account_id ?? "",
          coversMonth: l.covers_month?.slice(0, 7) ?? "",
          maintenanceId: l.maintenance_id ?? "",
          residentId: l.resident_id ?? "",
          clinicVisitId: l.clinic_visit_id ?? "",
          stockReceiptId: l.stock_receipt_id ?? "",
          depositBillId: l.deposit_bill_id ?? "",
          reading: { opening: text(r?.opening_reading), closing: text(r?.closing_reading), units: text(r?.units_used), label: r?.unit_label ?? "", rate: text(r?.unit_rate) },
        };
      }),
  });

  const loadError =
    billsResult.error?.message ?? form.error ?? readingsResult.error?.message ?? repaidResult.error?.message ?? photoError;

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
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.filterSupplier}
          <select name="supplier" defaultValue={fSupplier} className="rounded border border-border bg-background px-3 py-2 text-sm text-foreground">
            <option value="">{b.filterAnySupplier}</option>
            {suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.filterAnimal}
          <select name="animal" defaultValue={fAnimal} className="rounded border border-border bg-background px-3 py-2 text-sm text-foreground">
            <option value="">{b.filterAnyAnimal}</option>
            {residents.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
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
        <a href="/bills/export?list=bills" className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
          {t.management.expenses.download}
        </a>
      </div>
      {total > 0 && <p role="status" className="text-sm text-muted">{b.matchCount(total, rangeFrom + 1, Math.min(total, rangeFrom + SHOWN))}</p>}
      <BillOptionsProvider options={options} others={bills.filter((o) => !o.voided_at).map((o) => ({ id: o.id, label: labelOf(o) }))}>
      {bills.length === 0 ? (
        <p className="text-sm text-muted">{search ? b.findNone : filtered ? b.filterNone : queueOnly ? t.bills.general.queueNone : why ? t.bills.general.whyNone : b.none}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {bills.map((x) => (
            <li key={x.id} id={`bill-${x.id}`} className={`flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 text-sm ${x.voided_at ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-foreground">{nameOf(x)}</span>
                <span className="font-medium text-foreground">{formatBahtExact(Number(x.amount), locale, region.currencyCode)}</span>
              </div>
              <span className="text-xs text-muted">
                {[x.invoice_number ? b.invoiceNumberShown(x.invoice_number) : null, t.bills.general.billDated(billDateText(x, locale, t.bills.page.dateUnreadable)), x.note, payerText(x), pagesText(x)].filter(Boolean).join(" · ")}
              </span>
              <ul className="flex flex-col gap-1 text-xs text-muted">
                {[...x.bill_lines]
                  .sort((p, q) => p.position - q.position)
                  .map((l) => (
                    <li key={l.id} className="flex flex-wrap justify-between gap-2">
                      <span>
                        {[l.is_unallocated ? b.unallocatedName : kindName.get(l.kind_id), l.is_unallocated ? null : l.description, l.resident_id ? residentName.get(l.resident_id) : null, l.premises_id ? placeName.get(l.premises_id) : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      <span>{l.amount == null ? b.notPriced : formatBahtExact(Number(l.amount), locale, region.currencyCode)}</span>
                    </li>
                  ))}
              </ul>
              {x.voided_at && (
                <span className="text-xs font-medium text-danger">
                  {t.bills.correct.voidedBadge} · {t.bills.correct.voidedBecause(x.void_reason ?? "")}
                  {x.duplicate_of && byId.get(x.duplicate_of) ? " · " + t.bills.correct.repeatOf(labelOf(byId.get(x.duplicate_of)!)) : ""}
                </span>
              )}
              {!x.voided_at && x.correction_reason && <span className="text-xs text-muted">{t.bills.correct.correctedBecause(x.correction_reason)}</span>}
              {x.no_invoice_reason && !x.voided_at && (
                <div className="flex flex-col gap-1 text-xs text-muted">
                  <span>{photos.has(x.id) ? t.bills.correct.noInvoiceNowHas : reasonText(x)}</span>
                  {x.no_invoice_note && <span>{t.bills.correct.noInvoiceNoteShown(x.no_invoice_note)}</span>}
                  {canCorrect && <UndoNoInvoice billId={x.id} />}
                </div>
              )}
              {canCorrect && !x.voided_at && !x.no_invoice_reason && !photos.has(x.id) && (slips.get(x.id)?.length ?? 0) > 0 && <DeclareNoInvoice billId={x.id} />}
              {canCorrect && !x.voided_at && (
                <BillActions bill={inputOf(x)} />
              )}
              {heldOn.has(x.id) && <span role="status" className="text-xs text-muted">{t.bills.photo.heldWaiting(heldOn.get(x.id)!)}</span>}
              <BillPhotosSection kind="bill" ownerId={x.id} photos={photos.get(x.id) ?? visitPhotos.get(x.id) ?? []} canAdd={can(perms, "bills.all")} slips={slips.get(x.id) ?? []} canAddSlip={can(perms, "bills.all")} />
            </li>
          ))}
        </ul>
      )}
      </BillOptionsProvider>
      {(pageNo > 1 || rangeFrom + SHOWN < total) && (
        <nav className="flex gap-3" aria-label={b.pageNext}>
          {pageNo > 1 && <Link href={pageHref(pageNo - 1)} className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">{b.pagePrev}</Link>}
          {rangeFrom + SHOWN < total && <Link href={pageHref(pageNo + 1)} className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">{b.pageNext}</Link>}
        </nav>
      )}
    </main>
  );
}
