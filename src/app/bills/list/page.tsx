import Link from "next/link";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { formatBahtExact } from "@/lib/format";
import { billDateText, dateInputValue, type DatePrecision } from "@/lib/bills/date-precision";
import { driveImageUrl } from "@/lib/google/drive-client";
import { localLabel } from "@/lib/translations/labels";
import { kindsBySupplier } from "@/lib/bills/account-kinds";
import { allRows } from "@/lib/bills/export";
import { ACCOUNT_LOCATION_EMBED, accountSupplierText, type AccountLocationEmbed } from "@/lib/suppliers/locations";
import { BillPhotosSection, type BillPhoto } from "@/components/BillPhotosSection";
import { BillForm, type FormOptions } from "./BillForm";
import { BillActions } from "./BillActions";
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
};
type Bill = {
  id: string;
  supplier_id: string | null;
  supplier_location_id: string | null;
  no_name_on_receipt: boolean;
  bill_date: string | null;
  bill_period: string | null;
  date_precision: string;
  amount: number | string;
  vat_amount: number | string | null;
  note: string | null;
  voided_at: string | null;
  void_reason: string | null;
  duplicate_of: string | null;
  correction_reason: string | null;
  bill_lines: Line[];
};
type Reading = { bill_line_id: string; opening_reading: number | null; closing_reading: number | null; units_used: number | null; unit_label: string | null; unit_rate: number | null };

/** How many of the newest bills are listed; the Excel file holds them all. */
const SHOWN = 100;
const text = (v: number | string | null | undefined) => (v == null ? "" : String(v));

/**
 * /bills/list — the one bill screen (#bdsln step 2): every type of bill is entered here with typed lines, and listed here.
 * The whole page asks bills.all, the activity the bills policies and save_bill() ask; Change and Void also ask bills.correct.
 */
export default async function BillListPage({ searchParams }: { searchParams: Promise<{ queue?: string }> }) {
  const queueOnly = (await searchParams).queue === "1";
  const { supabase, perms } = await requirePermission("bills.all");
  const { t, locale } = await getT();
  const b = t.bills.entry;
  const canCorrect = can(perms, "bills.correct");

  let billsQuery = supabase
    .from("bills")
    .select(
      "id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, bill_period, date_precision, amount, vat_amount, note, voided_at, void_reason, duplicate_of, correction_reason, bill_lines(id, position, kind_id, description, amount, vat_applicable, vat_amount, vat_is_typed, is_unallocated, premises_id, account_id, covers_month, stock_receipt_id, maintenance_id, resident_id, clinic_visit_id)",
    )
    .order("bill_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(SHOWN);
  if (queueOnly) billsQuery = billsQuery.is("supplier_id", null).eq("no_name_on_receipt", false).is("voided_at", null);

  const [billsResult, kinds, suppliers, declaredResult, placesResult, accountsResult, residentsResult, jobsResult] = await Promise.all([
    billsQuery.returns<Bill[]>(),
    supabase.from("bill_kinds").select("id, key, label, parent_id, vat_rule, archived_at").order("sort").returns<{ id: string; key: string; label: string; parent_id: string | null; vat_rule: string; archived_at: string | null }[]>(),
    allRows<{ id: string; name: string }>((from, to) => supabase.from("suppliers").select("id, name").order("name").order("id").range(from, to)),
    supabase.from("supplier_kinds").select("supplier_id, kind_id").returns<{ supplier_id: string; kind_id: string }[]>(),
    supabase.from("premises").select("id, name").is("archived_at", null).order("name").returns<{ id: string; name: string }[]>(),
    supabase.from("bill_accounts").select(`id, supplier, account_ref, premises_id, ${ACCOUNT_LOCATION_EMBED}`).order("supplier").returns<{ id: string; supplier: string; account_ref: string | null; premises_id: string | null; supplier_location: AccountLocationEmbed }[]>(),
    supabase.rpc("bill_animal_picker"),
    can(perms, "maintenance.job_picker")
      ? supabase.from("maintenance_job_picker").select("id, job_code, title").order("updated_at", { ascending: false }).limit(100).returns<{ id: string; job_code: string; title: string }[]>()
      : Promise.resolve({ data: [] as { id: string; job_code: string; title: string }[], error: null }),
  ]);

  const bills = billsResult.data ?? [];
  const declared = kindsBySupplier(declaredResult.data ?? []);
  const residents = ((residentsResult.data ?? []) as { id: string; name: string; thai_name: string | null }[]).map((r) => ({ id: r.id, name: localLabel(locale, r.name, r.thai_name) }));
  const options: FormOptions = {
    kinds: (kinds.data ?? []).map((k) => ({ id: k.id, key: k.key, label: k.label, parentId: k.parent_id, vatRule: k.vat_rule, archived: k.archived_at != null })),
    suppliers: suppliers.map((s) => ({ ...s, kindIds: declared.get(s.id) ?? [] })),
    places: placesResult.data ?? [],
    accounts: (accountsResult.data ?? []).map((a) => ({ id: a.id, premisesId: a.premises_id, label: [accountSupplierText(a.supplier, a.supplier_location), a.account_ref].filter(Boolean).join(" · ") })),
    residents,
    jobs: (jobsResult.data ?? []).map((j) => ({ id: j.id, label: `${j.job_code} · ${j.title}` })),
  };

  const lineIds = bills.flatMap((x) => x.bill_lines.filter((l) => l.account_id).map((l) => l.id));
  const readingsResult = lineIds.length
    ? await supabase.from("meter_readings").select("bill_line_id, opening_reading, closing_reading, units_used, unit_label, unit_rate").in("bill_line_id", lineIds).returns<Reading[]>()
    : { data: [] as Reading[], error: null };
  const reading = new Map((readingsResult.data ?? []).map((r) => [r.bill_line_id, r]));

  const photos = new Map<string, BillPhoto[]>();
  let photoError: string | null = null;
  if (bills.length > 0) {
    const { data, error } = await supabase
      .from("attachments")
      .select("id, owner_id, drive_file_id, file_name")
      .eq("owner_type", "bill")
      .in("owner_id", bills.map((x) => x.id))
      .order("uploaded_at", { ascending: true })
      .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>();
    if (error) photoError = error.message;
    for (const a of data ?? []) {
      photos.set(a.owner_id, [...(photos.get(a.owner_id) ?? []), { id: a.id, url: driveImageUrl(a.drive_file_id), name: a.file_name ?? "", isPdf: /\.pdf$/i.test(a.file_name ?? "") }]);
    }
  }

  const kindName = new Map(options.kinds.map((k) => [k.id, k.label]));
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
  const placeName = new Map(options.places.map((p) => [p.id, p.name]));
  const residentName = new Map(residents.map((r) => [r.id, r.name]));
  const nameOf = (x: Bill) => (x.supplier_id ? (supplierName.get(x.supplier_id) ?? b.noSupplier) : x.no_name_on_receipt ? t.bills.page.noNameOnReceipt : b.noSupplier);
  const labelOf = (x: Bill) => [nameOf(x), formatBahtExact(Number(x.amount), locale), billDateText(x, locale, t.bills.page.dateUnreadable)].join(" · ");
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
    reason: "",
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
          reading: { opening: text(r?.opening_reading), closing: text(r?.closing_reading), units: text(r?.units_used), label: r?.unit_label ?? "", rate: text(r?.unit_rate) },
        };
      }),
  });

  const loadError =
    billsResult.error?.message ?? kinds.error?.message ?? declaredResult.error?.message ?? placesResult.error?.message ?? accountsResult.error?.message ?? residentsResult.error?.message ?? jobsResult.error?.message ?? readingsResult.error?.message ?? photoError;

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
      <BillForm options={options} />
      <div className="flex flex-wrap gap-2" role="group">
        <Link href="/bills/list" aria-current={!queueOnly} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${!queueOnly ? "border-primary text-primary" : "border-border text-muted"}`}>
          {t.bills.general.queueAll}
        </Link>
        <Link href="/bills/list?queue=1" aria-current={queueOnly} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${queueOnly ? "border-primary text-primary" : "border-border text-muted"}`}>
          {t.bills.general.queueFilter}
        </Link>
        {/* A file download from a route handler: a plain link, not client routing. */}
        <a href="/bills/export?list=bills" className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
          {t.management.expenses.download}
        </a>
      </div>
      {bills.length === 0 ? (
        <p className="text-sm text-muted">{queueOnly ? t.bills.general.queueNone : b.none}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {bills.map((x) => (
            <li key={x.id} className={`flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 text-sm ${x.voided_at ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-foreground">{nameOf(x)}</span>
                <span className="font-medium text-foreground">{formatBahtExact(Number(x.amount), locale)}</span>
              </div>
              <span className="text-xs text-muted">
                {[t.bills.general.billDated(billDateText(x, locale, t.bills.page.dateUnreadable)), x.note, photos.has(x.id) ? t.bills.general.pages(photos.get(x.id)!.length) : t.bills.general.noPages].filter(Boolean).join(" · ")}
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
                      <span>{l.amount == null ? b.notPriced : formatBahtExact(Number(l.amount), locale)}</span>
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
              {canCorrect && !x.voided_at && (
                <BillActions options={options} bill={inputOf(x)} others={bills.filter((o) => o.id !== x.id && !o.voided_at).map((o) => ({ id: o.id, label: labelOf(o) }))} />
              )}
              <BillPhotosSection kind="bill" ownerId={x.id} photos={photos.get(x.id) ?? []} canAdd={can(perms, "bills.all")} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
