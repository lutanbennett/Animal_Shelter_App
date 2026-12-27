import Link from "@/components/Link";
import { can } from "@/lib/permissions/can";
import type { requirePermission } from "@/lib/permissions/require";
import type { getT } from "@/lib/i18n/get-t";
import { formatBahtExact, formatDate } from "@/lib/format";
import { billDateText, dateInputValue, type DatePrecision } from "@/lib/bills/date-precision";
import { payerKey, payerOfColumns } from "@/lib/bills/payer";
import { driveImageUrl } from "@/lib/google/drive-client";
import { loadBillFormOptions } from "@/lib/bills/form-options";
import { loadBillPhotos } from "@/lib/bills/photos";
import { heldPagesByBill } from "@/lib/bills/held-pages";
import { photoStorage } from "@/lib/google/photo-storage";
import { BillPhotosSection, type BillPhoto } from "@/components/BillPhotosSection";
import { BillActions } from "./BillActions";
import { DeclareNoInvoice, UndoNoInvoice } from "./NoInvoice";
import type { BillInput } from "./actions";

// One bill's card, shared by /bills/list and /bills/<id> (#blrow t1) so the two can never offer different things.

/** The columns a card draws, for both pages. */
export const BILL_COLUMNS =
  "id, supplier_id, supplier_location_id, no_name_on_receipt, bill_date, bill_period, date_precision, amount, vat_amount, note, invoice_number, voided_at, void_reason, duplicate_of, correction_reason, is_closing_entry, paid_by_contact_id, paid_by_user_id, no_invoice_reason, no_invoice_declared_by, no_invoice_declared_at, no_invoice_note, bill_lines!bill_lines_bill_fkey(id, position, kind_id, description, amount, vat_applicable, vat_amount, vat_is_typed, is_unallocated, premises_id, account_id, covers_month, stock_receipt_id, maintenance_id, resident_id, clinic_visit_id, deposit_bill_id)";

/** Enough of a bill to name it in the "it repeats this one" choice and under a voided bill. */
export type LabelledBill = { id: string; supplier_id: string | null; no_name_on_receipt: boolean; amount: number | string; bill_date: string | null; bill_period: string | null; date_precision: string; voided_at: string | null };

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
export type Bill = {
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

type Loaded = Pick<Awaited<ReturnType<typeof requirePermission>>, "supabase" | "perms"> & Awaited<ReturnType<typeof getT>>;
const text = (v: number | string | null | undefined) => (v == null ? "" : String(v));

/** Everything the cards for these bills need. `labelled` names bills that are not drawn (the duplicate choices). */
export async function loadBillCards({ supabase, perms, t, locale, region }: Loaded, bills: Bill[], labelled: LabelledBill[] = []) {
  const b = t.bills.entry;
  const canCorrect = can(perms, "bills.correct");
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
  const nameOf = (x: LabelledBill) => (x.supplier_id ? (supplierName.get(x.supplier_id) ?? b.noSupplier) : x.no_name_on_receipt ? t.bills.page.noNameOnReceipt : b.noSupplier);
  const labelOf = (x: LabelledBill) => [nameOf(x), formatBahtExact(Number(x.amount), locale, region.currencyCode), billDateText(x, locale, t.bills.page.dateUnreadable)].join(" · ");
  const byId = new Map<string, LabelledBill>([...labelled, ...bills].map((x) => [x.id, x]));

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

  const error = form.error ?? readingsResult.error?.message ?? repaidResult.error?.message ?? photoError;
  const card = (x: Bill, linkToPage = false) => (
            <li key={x.id} id={`bill-${x.id}`} className={`flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 text-sm ${x.voided_at ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                {linkToPage ? (
                  <Link href={`/bills/${x.id}`} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">{nameOf(x)}</Link>
                ) : (
                  <span className="font-medium text-foreground">{nameOf(x)}</span>
                )}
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
  );
  return { options, card, labelOf, error };
}
