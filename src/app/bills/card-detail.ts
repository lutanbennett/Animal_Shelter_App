"use server";
// write-requests: read-only -- loadCardDetail only selects what an opened bill card needs (pickers, email text, slip match) and calls delivery_money, which reads.

import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import type { FormOptions } from "@/app/bills/list/BillForm";
import { loadBillFormOptions } from "@/lib/bills/form-options";
import type { MoneyRow } from "@/lib/management/delivery-money";
import { matchSlips, payeeSuppliers, type SlipMatch } from "@/lib/bills/slip-match";
import { slipKind, type SlipKind } from "@/lib/bills/slip-kind";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

// What an opened card on /bills needs and the grid does not (#pgown t5): the bill form's pickers, and for a payment slip
// the bills it could be attached to. Read when a card is opened, only for a login that reviews (bills.all); the recorder's
// card needs none of it.

/** What the page worked out for one waiting slip: the suggested bill (slip-match.ts), a warning kind (slip-kind.ts), and bills already holding a slip. */
export type SlipHint = { match: SlipMatch; kind: SlipKind | null; holders: string[] };

export type SlipBill = { id: string; label: string; supplierId: string; supplierName: string; date: string; amount: number };

export type CardDetail = {
  options: FormOptions;
  /** The bills a slip can be attached to (newest first). Empty unless the card is a slip. */
  slipBills: SlipBill[];
  hint: SlipHint | null;
  /** The supplier the bill form starts on. */
  supplierId: string;
  /** The plain text the email carried, "" when none. */
  emailBody: string;
  lines: { kindId: string; description: string; amount: string; stockReceiptId: string }[];
};

export type CardDetailResult = { ok: true; detail: CardDetail } | { ok: false; error: string };

type CardRow = {
  id: string;
  email_body: string | null;
  bill_date: string | null;
  amount: number | string | null;
  note: string | null;
  supplier_id: string | null;
  delivery_id: string | null;
  is_slip: boolean;
  slip_payee: string | null;
  /** Lines read for a person to confirm: today, the items of a delivery and the prices typed receiving them (0530). */
  prefill: { lines?: { stock_receipt_id?: string; kind_id?: string; description?: string | null; amount?: number | null }[] } | null;
};

type BillRow = { id: string; bill_date: string | null; amount: number | string; supplier_id: string | null };

export async function loadCardDetail(cardId: string): Promise<CardDetailResult> {
  const { t, locale } = await getT();
  const perms = await loadPermissions();
  if (!can(perms, "bills.all")) return { ok: false, error: t.bills.errors.notAuthorized };
  const supabase = await createClient();
  const columns = "id, email_body, bill_date, amount, note, supplier_id, delivery_id, is_slip, slip_payee, prefill";
  const [cardResult, form] = await Promise.all([
    supabase.from("bills_inbox").select(columns).eq("id", cardId).is("bill_id", null).maybeSingle<CardRow>(),
    loadBillFormOptions(supabase, perms, locale),
  ]);
  const card = cardResult.data;
  const loadError = await dbErrorTextOrNull("bills", cardResult.error ?? form.error);
  if (loadError) return { ok: false, error: loadError };
  if (!card || !form.options) return { ok: false, error: t.bills.errors.gone };

  let slipBills: SlipBill[] = [];
  let hint: SlipHint | null = null;
  let supplierId = card.supplier_id ?? "";
  if (card.is_slip) {
    // Every waiting slip is read, not just this one: two slips wanting one bill are flagged as competing.
    const [slips, newest, payees] = await Promise.all([
      supabase.from("bills_inbox").select(columns).is("bill_id", null).is("rejected_at", null).eq("is_slip", true).order("created_at", { ascending: true }).returns<CardRow[]>(),
      // The bills a slip may be attached to: the newest not voided.
      supabase.from("bills").select("id, bill_date, amount, supplier_id").is("voided_at", null).order("bill_date", { ascending: false, nullsFirst: false }).limit(150).returns<BillRow[]>(),
      supabase.from("supplier_payees").select("name, supplier_id, is_processor").returns<{ name: string; supplier_id: string | null; is_processor: boolean }[]>(),
    ]);
    const slipRows = slips.data ?? [];
    // A slip's day may fall outside the 150 newest bills: look its candidates up by the slip's REAL date (never the day the card was added).
    const slipDays = [...new Set(slipRows.flatMap((c) => (c.bill_date ? [c.bill_date] : [])))];
    const dayBills = slipDays.length
      ? ((await supabase.from("bills").select("id, bill_date, amount, supplier_id").is("voided_at", null).in("bill_date", slipDays).returns<BillRow[]>()).data ?? [])
      : [];
    const billRows: BillRow[] = [...(newest.data ?? [])];
    for (const x of dayBills) if (!billRows.some((y) => y.id === x.id)) billRows.push(x);
    const supplierIds = [...new Set(billRows.flatMap((x) => (x.supplier_id ? [x.supplier_id] : [])))];
    const supplierNames = new Map<string, string>();
    if (supplierIds.length) {
      const { data: sup } = await supabase.from("suppliers").select("id, name").in("id", supplierIds).returns<{ id: string; name: string }[]>();
      for (const s of sup ?? []) supplierNames.set(s.id, s.name);
    }
    slipBills = billRows.map((x) => ({ id: x.id, supplierId: x.supplier_id ?? "", supplierName: x.supplier_id ? (supplierNames.get(x.supplier_id) ?? "") : "", date: x.bill_date ?? "", amount: Number(x.amount), label: [x.bill_date ?? "", x.supplier_id ? (supplierNames.get(x.supplier_id) ?? "") : "", String(x.amount)].filter(Boolean).join(" · ") }));
    // Names held per supplier plus processors, for the match. A bill that already holds a slip is still suggested, and says so.
    const payeeRows = (payees.data ?? []).map((p) => ({ name: p.name, supplierId: p.supplier_id, isProcessor: p.is_processor }));
    const dayIds = dayBills.map((x) => x.id);
    const slipHolders = new Set(
      dayIds.length
        ? ((await supabase.from("attachments").select("owner_id").eq("owner_type", "bill").eq("purpose", "payment_slip").in("owner_id", dayIds).returns<{ owner_id: string }[]>()).data ?? []).map((a) => a.owner_id)
        : [],
    );
    const matches = matchSlips(
      slipRows.map((c) => ({ id: c.id, amount: c.amount == null ? "" : String(c.amount), date: c.bill_date ?? "", payee: c.slip_payee ?? "" })),
      slipBills.map((x) => ({ id: x.id, date: x.date, amount: x.amount, supplierId: x.supplierId, hasSlip: slipHolders.has(x.id) })),
      payeeRows,
    );
    const named = payeeSuppliers(card.slip_payee ?? "", payeeRows);
    if (matches[card.id]) hint = { match: matches[card.id], kind: slipKind(card.slip_payee ?? "", card.note ?? "", named.processor), holders: slipBills.filter((x) => slipHolders.has(x.id)).map((x) => x.id) };
    // A slip whose printed name was learned for exactly one supplier opens with that supplier chosen; two suppliers is left for a person (#lrnnm t3).
    const suppliers = [...named.suppliers];
    if (!supplierId && suppliers.length === 1) supplierId = suppliers[0];
  }

  // A receipt deleted since it was received is dropped from its line, or the bill could not be saved.
  // delivery_money() rather than the table: a Bills card holder need not receive stock to read it (0531).
  const receipts = card.delivery_id ? await supabase.rpc("delivery_money", { p_deliveries: [card.delivery_id] }) : null;
  const live = new Set(((receipts?.data ?? []) as MoneyRow[]).map((r) => r.receipt_id));

  return {
    ok: true,
    detail: {
      options: form.options,
      slipBills,
      hint,
      supplierId,
      emailBody: card.email_body ?? "",
      lines: (card.prefill?.lines ?? []).map((l) => ({
        kindId: l.kind_id ?? "",
        description: l.description ?? "",
        amount: l.amount == null ? "" : String(l.amount),
        stockReceiptId: l.stock_receipt_id && live.has(l.stock_receipt_id) ? l.stock_receipt_id : "",
      })),
    },
  };
}
