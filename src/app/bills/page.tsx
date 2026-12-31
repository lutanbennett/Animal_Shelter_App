import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { refuseFor } from "@/lib/auth/require-role";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";
import { canUseBills } from "@/lib/bills/access";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { getT } from "@/lib/i18n/get-t";
import { appUserLabel, loadAppUsersById } from "@/lib/auth/app-users";
import { formatDateTime, todayIso } from "@/lib/format";
import { driveImageUrl } from "@/lib/google/drive-client";
import { loadBillFormOptions } from "@/lib/bills/form-options";
import type { MoneyRow } from "@/lib/management/delivery-money";
import { ActionChips } from "@/components/ActionChips";
import { EmailRefusals } from "./EmailRefusals";
import { BillsInbox, type BillCard, type SlipHint } from "./BillsInbox";
import { matchSlips, payeeSuppliers } from "@/lib/bills/slip-match";
import { slipKind } from "@/lib/bills/slip-kind";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

type Row = {
  id: string;
  taken_by: string | null;
  paid_by_taker: boolean;
  source: string;
  email_from: string | null;
  email_subject: string | null;
  email_body: string | null;
  email_received_at: string | null;
  created_at: string;
  bill_date: string | null;
  amount: number | string | null;
  note: string | null;
  supplier_id: string | null;
  email_sender_check: string | null;
  rejected_at: string | null;
  reject_reason: string | null;
  delivery_id: string | null;
  maintenance_id: string | null;
  is_slip: boolean;
  slip_payee: string | null;
  /** Lines read for a person to confirm: today, the items of a delivery and the prices typed receiving them (0530). */
  prefill: { lines?: { stock_receipt_id?: string; kind_id?: string; description?: string | null; amount?: number | null }[] } | null;
};

/** How many rejected cards are listed, newest first. All of them are kept. */
const REJECTED_SHOWN = 30;

/**
 * /bills — receipts waiting for review (#bdsln step 3). A login with the record card photographs one and types the amount and
 * a short note; a Bills card holder finalises it into a bill or rejects it. Opens for either (canUseBills); the database
 * shows a recorder only their own cards. "Bills" on screen, never "receipts" for the shelter's own donation receipts (0168).
 */
export default async function BillsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const perms = await loadPermissions();
  if (!canUseBills(perms)) refuseFor(perms);

  const { t, locale } = await getT();
  const b = t.bills.page;
  // One chip per page that hangs off this one, each drawn only when the destination itself would open (same registry entry).
  const chips = ["/bills/new", "/bills/list", "/bills/utilities", "/bills/vet-costs", "/bills/import", "/bills/settings"].flatMap((href) => {
    const route = routeFor(href);
    return route && canOpen(perms, route) ? [{ href, label: route.label(t) }] : [];
  });
  const reviews = can(perms, "bills.all");

  const columns = "id, taken_by, paid_by_taker, source, email_from, email_subject, email_body, email_received_at, created_at, bill_date, amount, note, supplier_id, rejected_at, reject_reason, delivery_id, maintenance_id, prefill, email_sender_check, is_slip, slip_payee";
  const [waitingResult, rejectedResult, form, refusalsResult, billsResult] = await Promise.all([
    supabase.from("bills_inbox").select(columns).is("bill_id", null).is("rejected_at", null).order("created_at", { ascending: true }).returns<Row[]>(),
    supabase.from("bills_inbox").select(columns).not("rejected_at", "is", null).order("rejected_at", { ascending: false }).limit(REJECTED_SHOWN).returns<Row[]>(),
    reviews ? loadBillFormOptions(supabase, perms, locale) : Promise.resolve(null),
    // Mail to this shelter's bills address that could not be filed. The database shows it to bills.all holders only.
    reviews
      ? supabase.from("bills_email_refusals").select("id, received_at, email_from, reason, email_body").is("dismissed_at", null).order("received_at", { ascending: false }).limit(20).returns<{ id: string; received_at: string; email_from: string | null; reason: string; email_body: string | null }[]>()
      : Promise.resolve({ data: [] as { id: string; received_at: string; email_from: string | null; reason: string; email_body: string | null }[] }),
    // The bills a slip may be attached to: the newest not voided. Only a Bills card holder confirms, so only they read them.
    reviews
      ? supabase.from("bills").select("id, bill_date, amount, supplier_id").is("voided_at", null).order("bill_date", { ascending: false, nullsFirst: false }).limit(150).returns<{ id: string; bill_date: string | null; amount: number | string; supplier_id: string | null }[]>()
      : Promise.resolve({ data: [] as { id: string; bill_date: string | null; amount: number | string; supplier_id: string | null }[] }),
  ]);
  // A slip's day may fall outside the 150 newest bills: look its candidates up by the slip's REAL date (never the day the card was added).
  type BillRow = { id: string; bill_date: string | null; amount: number | string; supplier_id: string | null };
  const slipRows = reviews ? (waitingResult.data ?? []).filter((c) => c.is_slip) : [];
  const slipDays = [...new Set(slipRows.flatMap((c) => (c.bill_date ? [c.bill_date] : [])))];
  const dayBills = slipDays.length
    ? ((await supabase.from("bills").select("id, bill_date, amount, supplier_id").is("voided_at", null).in("bill_date", slipDays).returns<BillRow[]>()).data ?? [])
    : [];
  const billRows: BillRow[] = [...(billsResult.data ?? [])];
  for (const x of dayBills) if (!billRows.some((y) => y.id === x.id)) billRows.push(x);
  const supplierIds = [...new Set(billRows.flatMap((x) => (x.supplier_id ? [x.supplier_id] : [])))];
  const supplierNames = new Map<string, string>();
  if (supplierIds.length) {
    const { data: sup } = await supabase.from("suppliers").select("id, name").in("id", supplierIds).returns<{ id: string; name: string }[]>();
    for (const s of sup ?? []) supplierNames.set(s.id, s.name);
  }
  const slipBills = billRows.map((x) => ({ id: x.id, supplierId: x.supplier_id ?? "", supplierName: x.supplier_id ? (supplierNames.get(x.supplier_id) ?? "") : "", date: x.bill_date ?? "", amount: Number(x.amount), label: [x.bill_date ?? "", x.supplier_id ? (supplierNames.get(x.supplier_id) ?? "") : "", String(x.amount)].filter(Boolean).join(" · ") }));
  // Names held per supplier plus processors, for the match. A bill that already holds a slip is still suggested, and says so.
  const payeeRows = reviews ? ((await supabase.from("supplier_payees").select("name, supplier_id, is_processor").returns<{ name: string; supplier_id: string | null; is_processor: boolean }[]>()).data ?? []) : [];
  const dayIds = dayBills.map((x) => x.id);
  const slipHolders = new Set(
    dayIds.length
      ? ((await supabase.from("attachments").select("owner_id").eq("owner_type", "bill").eq("purpose", "payment_slip").in("owner_id", dayIds).returns<{ owner_id: string }[]>()).data ?? []).map((a) => a.owner_id)
      : [],
  );
  const matches = matchSlips(
    slipRows.map((c) => ({ id: c.id, amount: c.amount == null ? "" : String(c.amount), date: c.bill_date ?? "", payee: c.slip_payee ?? "" })),
    slipBills.map((x) => ({ id: x.id, date: x.date, amount: x.amount, supplierId: x.supplierId, hasSlip: slipHolders.has(x.id) })),
    payeeRows.map((p) => ({ name: p.name, supplierId: p.supplier_id, isProcessor: p.is_processor })),
  );
  const slipHints: Record<string, SlipHint> = {};
  for (const c of slipRows) {
    const processor = payeeSuppliers(c.slip_payee ?? "", payeeRows.map((p) => ({ name: p.name, supplierId: p.supplier_id, isProcessor: p.is_processor }))).processor;
    slipHints[c.id] = { match: matches[c.id], kind: slipKind(c.slip_payee ?? "", c.note ?? "", processor), holders: slipBills.filter((x) => slipHolders.has(x.id)).map((x) => x.id) };
  }
  const waiting = waitingResult.data ?? [];
  const rejected = rejectedResult.data ?? [];
  const all = [...waiting, ...rejected];

  // A receipt deleted since it was received is dropped from its line, or the bill could not be saved.
  const deliveryIds = [...new Set(waiting.flatMap((c) => (c.delivery_id ? [c.delivery_id] : [])))];
  const [photosResult, takers, liveReceipts] = await Promise.all([
    all.length
      ? supabase
          .from("attachments")
          .select("id, owner_id, drive_file_id, file_name")
          .eq("owner_type", "bill_inbox")
          .in("owner_id", all.map((c) => c.id))
          .order("uploaded_at", { ascending: true })
          .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>()
      : Promise.resolve({ data: [], error: null }),
    loadAppUsersById(supabase, all.flatMap((c) => (c.taken_by ? [c.taken_by] : []))),
    // delivery_money() rather than the table: a Bills card holder need not receive stock to read it (0531).
    reviews && deliveryIds.length
      ? supabase.rpc("delivery_money", { p_deliveries: deliveryIds })
      : Promise.resolve({ data: [], error: null }),
  ]);
  const live = new Set(((liveReceipts.data ?? []) as MoneyRow[]).map((r) => r.receipt_id));

  const photosByCard = new Map<string, BillCard["photos"]>();
  for (const p of photosResult.data ?? []) {
    const list = photosByCard.get(p.owner_id) ?? [];
    list.push({ id: p.id, url: driveImageUrl(p.drive_file_id), name: p.file_name ?? "", isPdf: /\.pdf$/i.test(p.file_name ?? "") });
    photosByCard.set(p.owner_id, list);
  }

  // Photos kept while Drive is disconnected, for the waiting cards only: the folded rejected list does not draw them (record_files_waiting asks the card's own read check; 0586).
  const heldByCard = new Map<string, number>();
  await Promise.all(waiting.map(async (c) => {
    const { data: n } = await supabase.rpc("record_files_waiting", { p_owner_type: "bill_inbox", p_owner_id: c.id });
    if (typeof n === "number" && n > 0) heldByCard.set(c.id, n);
  }));

  const toCard = (c: Row): BillCard => {
    const taker = c.taken_by ? takers.get(c.taken_by) : undefined;
    return {
      id: c.id,
      addedBy:
        c.source === "email"
          ? b.addedByEmail(c.email_from ?? "—", c.email_subject ?? "", formatDateTime(c.email_received_at ?? c.created_at, locale))
          : b.addedBy(taker ? appUserLabel(taker) : "—", formatDateTime(c.created_at, locale)),
      amount: c.amount == null ? "" : String(c.amount),
      date: c.bill_date ?? todayIso(new Date(c.created_at).getTime()),
      note: c.note ?? "",
      // Read-only text of the email, drawn only for the card the other actions on this card ask (bills.all).
      emailBody: reviews ? c.email_body ?? "" : "",
      // A slip whose printed name was learned for exactly one supplier opens with that supplier chosen; two suppliers is left for a person (#lrnnm t3).
      supplierId: c.supplier_id ?? (c.is_slip ? [...payeeSuppliers(c.slip_payee ?? "", payeeRows.map((p) => ({ name: p.name, supplierId: p.supplier_id, isProcessor: p.is_processor }))).suppliers].filter((_, __, all) => all.length === 1)[0] : undefined) ?? "",
      sender: c.email_sender_check,
      rejectReason: c.reject_reason ?? "",
      fromDelivery: c.delivery_id != null,
      maintenanceId: c.maintenance_id ?? "",
      isSlip: c.is_slip,
      slipPayee: c.slip_payee ?? "",
      lines: (c.prefill?.lines ?? []).map((l) => ({
        kindId: l.kind_id ?? "",
        description: l.description ?? "",
        amount: l.amount == null ? "" : String(l.amount),
        stockReceiptId: l.stock_receipt_id && live.has(l.stock_receipt_id) ? l.stock_receipt_id : "",
      })),
      photos: photosByCard.get(c.id) ?? [],
      heldPhotos: heldByCard.get(c.id) ?? 0,
      paidBy: c.paid_by_taker && c.taken_by ? `user:${c.taken_by}` : "",
    };
  };

  const loadError = await dbErrorTextOrNull("bills", waitingResult.error ?? rejectedResult.error ?? photosResult.error ?? form?.error);

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.bills.title}</h1>
        <p className="text-sm text-muted">{reviews ? b.subtitleReview : b.subtitleRecord}</p>
      </div>
      {loadError && <p className="text-sm text-danger">{loadError}</p>}
      <ActionChips chips={chips} />
      {reviews && (refusalsResult.data ?? []).length > 0 && (
        <EmailRefusals
          title={b.emailRefusalsTitle}
          hint={b.emailRefusalsHint}
          dismissLabel={b.dismiss}
          items={(refusalsResult.data ?? []).map((r) => ({ id: r.id, text: b.emailRefusalLine(r.email_from ?? "", formatDateTime(r.received_at, locale), r.reason), body: r.email_body }))}
          bodyLabel={b.emailBody}
        />
      )}
      <BillsInbox cards={waiting.map(toCard)} rejected={rejected.map(toCard)} options={form?.options ?? null} slipBills={slipBills} canAttach={reviews} slipHints={slipHints} />
    </main>
  );
}
