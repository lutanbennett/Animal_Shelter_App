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
export async function saveBill(input: BillInput, requestId: string | null, cardId?: string): Promise<ActionResult<{ id: string }>> {
  return wrapped<{ id: string }>("bills.saveBill", requestId, async (t) => {
    const result = await writeBill(input, t, cardId);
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
    if (!reason.trim()) return { ok: false, error: t.bills.correct.reasonNeeded };
    if (duplicateOf === billId) return { ok: false, error: t.bills.correct.notItself };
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
      .update({ voided_at: new Date().toISOString(), voided_by: user?.id ?? null, void_reason: reason.trim(), duplicate_of: duplicateOf || null }, { count: "exact" })
      .eq("id", billId)
      .is("voided_at", null);
    // A repaid bill refuses voiding by key (bill.repaid, 0553).
    if (error) return { ok: false, error: dbRefusal("bills.voidBill", error, t).error };
    if (!count) return { ok: false, error: t.bills.correct.goneOrVoided };
    revalidateBills();
    return { ok: true };
  });
}

export type Lookalike = { id: string; date: string; amount: number; note: string };

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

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
    const to = cols.date_precision === "month" ? addDays(from, 31) : cols.date_precision === "year" ? addDays(from, 366) : from;
    q = q.or(`and(bill_date.gte.${addDays(from, -3)},bill_date.lte.${addDays(to, 3)}),date_precision.eq.none`);
  }
  const { data } = await q.limit(5).returns<{ id: string; bill_date: string | null; bill_period: string | null; amount: number | string; note: string | null }[]>();
  return (data ?? []).map((b) => ({ id: b.id, date: b.bill_date ?? b.bill_period ?? "", amount: Number(b.amount), note: b.note ?? "" }));
}
