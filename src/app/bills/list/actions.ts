"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { parseBahtAmount, todayIso } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { dbRefusal } from "@/lib/db-refusal";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { formDateColumns, type DatePrecision } from "@/lib/bills/date-precision";
import { supplierOfAccount } from "@/lib/bills/account-supplier";
import { checkVoid, lookalikeWindow } from "@/lib/bills/void-check";
import { writeBill, type BillInput } from "@/lib/bills/save";

// Every write on the one bill screen (#bdsln step 2). A bill is saved by save_bill() alone, which asks bills.all, and
// bills.correct for an existing bill; voiding updates the row and asks both, as its policy does.

export type { BillInput, LineInput, ReadingInput } from "@/lib/bills/save";

async function wrapped<R extends object = object>(action: string, requestId: string | null, body: (t: Dictionary) => Promise<ActionResult<R>>): Promise<ActionResult<R>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<R>(
    action,
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action, db: supabase },
    () => body(t),
  );
}

function revalidateBills() {
  revalidatePath("/bills/list");
  revalidatePath("/bills/utilities");
  revalidatePath("/management/expenses");
  revalidatePath("/bills");
  revalidatePath("/home");
}

/** cardId: finalising a waiting card (/bills) instead of typing a bill from scratch. */
export async function saveBill(input: BillInput, requestId: string | null, cardId?: string, fromSlip?: boolean): Promise<ActionResult<{ id: string }>> {
  return wrapped<{ id: string }>("bills.saveBill", requestId, async (t) => {
    const result = await writeBill(input, t, cardId, fromSlip);
    if (!result.ok) return result;
    revalidateBills();
    return { ok: true, id: result.id };
  });
}

export async function voidBill(billId: string, reason: string, duplicateOf: string, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.voidBill", requestId, async (t) => {
    const e = t.bills.errors;
    const perms = await loadPermissions();
    if (!can(perms, "bills.all") || !can(perms, "bills.correct")) return { ok: false, error: e.notAuthorized };
    const voidCheck = checkVoid(billId, reason, duplicateOf);
    if (!voidCheck.ok) return { ok: false, error: t.bills.correct[voidCheck.key] };
    const supabase = await createClient();
    if (duplicateOf) {
      const { data: kept } = await supabase.from("bills").select("id").eq("id", duplicateOf).is("voided_at", null).maybeSingle<{ id: string }>();
      if (!kept) return { ok: false, error: t.bills.correct.keptGone };
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error, count } = await supabase
      .from("bills")
      .update({ voided_at: new Date().toISOString(), voided_by: user?.id ?? null, void_reason: voidCheck.reason, duplicate_of: voidCheck.duplicateOf }, { count: "exact" })
      .eq("id", billId)
      .is("voided_at", null);
    // A repaid bill refuses voiding by key (bill.repaid, 0553).
    if (error) return { ok: false, error: dbRefusal("bills.voidBill", error, t).error };
    if (!count) return { ok: false, error: t.bills.correct.goneOrVoided };
    revalidateBills();
    return { ok: true };
  });
}

export type RepeatInvoice = { id: string; date: string; amount: number };

/**
 * Bills of the same supplier that already carry this invoice number (0579 decision: an ordinary query, never a block). Not the bill
 * being edited, never a voided one. No supplier or no number: nothing to compare, so nothing is said.
 */
export async function findRepeatInvoice(input: { supplierId: string; invoiceNumber: string; billId?: string }): Promise<RepeatInvoice[]> {
  const number = input.invoiceNumber.trim();
  if (!number || !input.supplierId || !can(await loadPermissions(), "bills.all")) return [];
  const supabase = await createClient();
  let q = supabase.from("bills").select("id, bill_date, bill_period, amount").eq("supplier_id", input.supplierId).eq("invoice_number", number).is("voided_at", null);
  if (input.billId) q = q.neq("id", input.billId);
  const { data } = await q.limit(5).returns<{ id: string; bill_date: string | null; bill_period: string | null; amount: number | string }[]>();
  return (data ?? []).map((b) => ({ id: b.id, date: b.bill_date ?? b.bill_period ?? "", amount: Number(b.amount) }));
}

export type Lookalike = { id: string; date: string; amount: number; note: string };

/**
 * Bills already recorded that look like the one being entered: same supplier (or none named), same total, same day, widening to
 * three days either side of the period when the day is unknown. It asks and never refuses. Voided bills never match.
 */
export async function findLookalikeBills(input: { supplierId?: string; accountId?: string; amount: string; date: string; precision?: DatePrecision }): Promise<Lookalike[]> {
  if (!can(await loadPermissions(), "bills.all")) return [];
  const amount = parseBahtAmount(input.amount);
  if (!amount.ok || amount.value == null) return [];
  const cols = formDateColumns(input.precision, input.date, todayIso());
  if (!cols) return [];
  const supabase = await createClient();
  const supplierId = input.supplierId || (input.accountId ? (await supplierOfAccount(input.accountId)).supplierId : "");
  let q = supabase.from("bills").select("id, bill_date, bill_period, amount, note").eq("amount", amount.value).is("voided_at", null);
  q = supplierId ? q.eq("supplier_id", supplierId) : q.is("supplier_id", null);
  if (cols.date_precision === "day" && cols.bill_date) {
    q = q.eq("bill_date", cols.bill_date);
  } else {
    const from = cols.bill_period ?? todayIso();
    const w = lookalikeWindow(cols.date_precision, from);
    q = q.or(`and(bill_date.gte.${w.gte},bill_date.lte.${w.lte}),date_precision.eq.none`);
  }
  const { data } = await q.limit(5).returns<{ id: string; bill_date: string | null; bill_period: string | null; amount: number | string; note: string | null }[]>();
  return (data ?? []).map((b) => ({ id: b.id, date: b.bill_date ?? b.bill_period ?? "", amount: Number(b.amount), note: b.note ?? "" }));
}

const NO_INVOICE_REASONS = ["lost", "damaged", "never_issued"] as const;

/** The invoice will never come, for a bill that has a payment slip (#slgap t5). declare_no_invoice() asks bills.correct and refuses a bill with no slip. */
export async function declareNoInvoice(billId: string, reason: string, note: string, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.declareNoInvoice", requestId, async (t) => {
    const perms = await loadPermissions();
    if (!can(perms, "bills.correct")) return { ok: false, error: t.bills.errors.notAuthorized };
    if (!(NO_INVOICE_REASONS as readonly string[]).includes(reason)) return { ok: false, error: t.bills.correct.noInvoiceChoose };
    const supabase = await createClient();
    const { error } = await supabase.rpc("declare_no_invoice", { p_bill: billId, p_reason: reason, p_note: note.trim() || null });
    if (error) return dbRefusal("bills.declareNoInvoice", error, t);
    revalidateBills();
    revalidatePath("/awaiting-documents");
    return { ok: true };
  });
}

/** Takes the reason off a bill, so the invoice is expected again (and it returns to /awaiting-documents if it still has none). */
export async function undoNoInvoice(billId: string, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.undoNoInvoice", requestId, async (t) => {
    const perms = await loadPermissions();
    if (!can(perms, "bills.correct")) return { ok: false, error: t.bills.errors.notAuthorized };
    const supabase = await createClient();
    const { error } = await supabase.rpc("undo_no_invoice", { p_bill: billId });
    if (error) return dbRefusal("bills.undoNoInvoice", error, t);
    revalidateBills();
    revalidatePath("/awaiting-documents");
    return { ok: true };
  });
}
