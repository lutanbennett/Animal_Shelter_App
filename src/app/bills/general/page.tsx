import Link from "next/link";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { formatBahtExact } from "@/lib/format";
import { billDateText, dateInputValue, type DatePrecision } from "@/lib/bills/date-precision";
import { driveImageUrl } from "@/lib/google/drive-client";
import { BillPhotosSection, type BillPhoto } from "@/components/BillPhotosSection";
import { BillRowActions } from "../BillRowActions";
import { BillSupplierControl } from "../BillSupplierControl";
import { ACCOUNT_LOCATION_EMBED, accountSupplierText, type AccountLocationEmbed } from "@/lib/suppliers/locations";

type Row = {
  id: string;
  kind_id: string;
  premises_id: string | null;
  account_id: string | null;
  no_name_on_receipt: boolean;
  bill_date: string | null;
  bill_period: string | null;
  date_precision: string;
  amount: number | string;
  note: string | null;
  vat_amount: number | string | null;
  voided_at: string | null;
  void_reason: string | null;
  duplicate_of: string | null;
  correction_reason: string | null;
};

/**
 * /bills/general — general bills already filed (materials, cleaning products, Other), each with the pages on it and an
 * add-a-page control. The whole page asks bills.general, the activity the general_bills policy asks; the add control asks
 * the same activity the upload route asks for a general_bill owner (mayFileBill: bills.general).
 */
export default async function GeneralBillsPage({ searchParams }: { searchParams: Promise<{ queue?: string }> }) {
  const queueOnly = (await searchParams).queue === "1";
  const { supabase, perms } = await requirePermission("bills.general");
  const { t, locale } = await getT();
  const g = t.bills.general;

  const [billsResult, kindsResult, premisesResult, accountsResult] = await Promise.all([
    supabase
      .from("general_bills")
      .select("id, kind_id, premises_id, account_id, no_name_on_receipt, bill_date, bill_period, date_precision, amount, note, vat_amount, voided_at, void_reason, duplicate_of, correction_reason")
      .order("bill_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .returns<Row[]>(),
    supabase.from("bill_kinds").select("id, label").returns<{ id: string; label: string }[]>(),
    supabase.from("premises").select("id, name").returns<{ id: string; name: string }[]>(),
    supabase.from("bill_accounts").select(`id, supplier, account_ref, ${ACCOUNT_LOCATION_EMBED}`).returns<{ id: string; supplier: string; account_ref: string | null; supplier_location: AccountLocationEmbed }[]>(),
  ]);

  const all = billsResult.data ?? [];
  // The queue is the bills nobody has looked at: no supplier AND not flagged as having no name on the receipt.
  const inQueue = (b: Row) => !b.voided_at && !b.account_id && !b.no_name_on_receipt;
  const queueCount = all.filter(inQueue).length;
  const bills = queueOnly ? all.filter(inQueue) : all;
  const photosByBill = new Map<string, BillPhoto[]>();
  let photoError: string | null = null;
  if (bills.length > 0) {
    const { data, error } = await supabase
      .from("attachments")
      .select("id, owner_id, drive_file_id, file_name")
      .eq("owner_type", "general_bill")
      .in("owner_id", bills.map((b) => b.id))
      .order("uploaded_at", { ascending: true })
      .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>();
    if (error) photoError = error.message;
    for (const a of data ?? []) {
      const list = photosByBill.get(a.owner_id) ?? [];
      list.push({ id: a.id, url: driveImageUrl(a.drive_file_id), name: a.file_name ?? "", isPdf: /\.pdf$/i.test(a.file_name ?? "") });
      photosByBill.set(a.owner_id, list);
    }
  }

  const kindName = new Map((kindsResult.data ?? []).map((k) => [k.id, k.label]));
  const placeName = new Map((premisesResult.data ?? []).map((p) => [p.id, p.name]));
  const accountName = new Map((accountsResult.data ?? []).map((a) => [a.id, a.account_ref ? accountSupplierText(a.supplier, a.supplier_location) + " · " + a.account_ref : accountSupplierText(a.supplier, a.supplier_location)]));
  const canAdd = can(perms, "bills.general");
  // Change and Void ask bills.correct, which is what correctBill and voidBill ask (with bills.general, the table's own activity).
  const canCorrect = can(perms, "bills.correct") && canAdd;
  const c = t.bills.correct;
  const accountOptions = (accountsResult.data ?? []).map((a) => ({ id: a.id, label: accountName.get(a.id) ?? a.supplier }));
  const labelOf = (b: Row) => [kindName.get(b.kind_id), b.premises_id ? placeName.get(b.premises_id) : null, formatBahtExact(Number(b.amount), locale), billDateText(b, locale, t.bills.page.dateUnreadable)].filter(Boolean).join(" · ");
  const byId = new Map(all.map((b) => [b.id, b]));
  const loadError = billsResult.error?.message ?? photoError;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{g.title}</h1>
        <p className="text-sm text-muted">{g.subtitle}</p>
      </div>
      {loadError && <p className="text-sm text-danger">{loadError}</p>}
      <Link href="/bills" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
        {g.backToBills}
      </Link>
      <div className="flex flex-wrap gap-2" role="group">
        <Link href="/bills/general" aria-current={!queueOnly} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${!queueOnly ? "border-primary text-primary" : "border-border text-muted"}`}>
          {g.queueAll}
        </Link>
        <Link href="/bills/general?queue=1" aria-current={queueOnly} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${queueOnly ? "border-primary text-primary" : "border-border text-muted"}`}>
          {g.queueFilter} ({queueCount})
        </Link>
      </div>
      {bills.some((b) => !b.voided_at) && (
        // A file download from a route handler: a plain link, not client routing.
        <a href={queueOnly ? "/bills/export?list=general&queue=1" : "/bills/export?list=general"} className="inline-flex min-h-11 items-center self-start rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
          {t.management.expenses.download}
        </a>
      )}
      {bills.length === 0 ? (
        <p className="text-sm text-muted">{queueOnly ? g.queueNone : g.none}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {bills.map((b) => {
            const photos = photosByBill.get(b.id) ?? [];
            return (
              <li key={b.id} className={`flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 text-sm ${b.voided_at ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-foreground">
                    {[kindName.get(b.kind_id), b.premises_id ? placeName.get(b.premises_id) : null].filter(Boolean).join(" · ")}
                  </span>
                  <span className="font-medium text-foreground">{formatBahtExact(Number(b.amount), locale)}</span>
                </div>
                <span className="text-xs text-muted">
                  {[b.account_id ? accountName.get(b.account_id) : b.no_name_on_receipt ? g.noNameOnReceipt : null, g.billDated(billDateText(b, locale, t.bills.page.dateUnreadable)), b.note, photos.length > 0 ? g.pages(photos.length) : g.noPages]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {b.voided_at && (
                  <span className="text-xs font-medium text-danger">
                    {c.voidedBadge} · {c.voidedBecause(b.void_reason ?? "")}
                    {b.duplicate_of && byId.get(b.duplicate_of) ? " · " + c.repeatOf(labelOf(byId.get(b.duplicate_of)!)) : ""}
                  </span>
                )}
                {!b.voided_at && b.correction_reason && <span className="text-xs text-muted">{c.correctedBecause(b.correction_reason)}</span>}
                {canCorrect && !b.voided_at && (
                  <BillRowActions
                    bill={{ table: "general_bills", id: b.id, amount: String(b.amount), vat: b.vat_amount == null ? "" : String(b.vat_amount), note: b.note ?? "", precision: b.date_precision as DatePrecision, dateValue: dateInputValue(b) }}
                    others={all.filter((o) => o.id !== b.id && !o.voided_at).map((o) => ({ id: o.id, label: labelOf(o) }))}
                  />
                )}
                {canCorrect && !b.voided_at && (
                  <BillSupplierControl billId={b.id} accountId={b.account_id ?? ""} noName={b.no_name_on_receipt} accounts={accountOptions} />
                )}
                <BillPhotosSection kind="general_bill" ownerId={b.id} photos={photos} canAdd={canAdd} />
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
