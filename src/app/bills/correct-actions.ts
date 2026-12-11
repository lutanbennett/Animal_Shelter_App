"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { parseBahtAmount, todayIso } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { formDateColumns, type DatePrecision } from "@/lib/bills/date-precision";

// Correcting and voiding a filed bill (#bedit, 0520). Both ask bills.correct (the card correct_bills) AND the activity of the bill's own
// table (bills.general / bills.utilities), which is what the update policy asks. A hard delete is deliberately not offered: a voided bill
// keeps its photograph and who entered it, and the audit trigger from 0519 keeps the before and after of every change.

type BillTable = "general_bills" | "utility_bills";
const ACTIVITY = { general_bills: "bills.general", utility_bills: "bills.utilities" } as const;

async function wrapped<R extends object>(
  action: string,
  requestId: string | null,
  body: (t: Dictionary) => Promise<ActionResult<R>>,
): Promise<ActionResult<R>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<R>(
    action,
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action, db: supabase },
    () => body(t),
  );
}

async function mayChange(table: BillTable): Promise<boolean> {
  const perms = await loadPermissions();
  return can(perms, "bills.correct") && can(perms, ACTIVITY[table]);
}

export type CorrectionInput = {
  amount: string;
  date: string;
  datePrecision?: DatePrecision;
  /** The VAT printed on the invoice, in baht; blank when it states none. */
  vat: string;
  note: string;
  /** Why the bill is being changed. Required: the app refuses an empty one (the trigger cannot, an original entry has none). */
  reason: string;
};

/** Changes the amount, date, VAT and note of a filed bill, and records why. Refuses an empty reason and a voided bill. */
export async function correctBill(table: BillTable, billId: string, input: CorrectionInput, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.correctBill", requestId, async (t) => {
    const e = t.bills.errors;
    if (table !== "general_bills" && table !== "utility_bills") return { ok: false, error: e.failed };
    if (!(await mayChange(table))) return { ok: false, error: e.notAuthorized };
    const reason = input.reason.trim();
    if (!reason) return { ok: false, error: t.bills.correct.reasonNeeded };
    const amount = parseBahtAmount(input.amount);
    if (!amount.ok) return { ok: false, error: e.costInvalid };
    if (amount.value == null) return { ok: false, error: e.amountNeeded };
    const vat = parseBahtAmount(input.vat);
    if (!vat.ok) return { ok: false, error: e.costInvalid };
    const dateCols = formDateColumns(input.datePrecision, input.date, todayIso());
    if (!dateCols) return { ok: false, error: e.dateInvalid };

    const supabase = await createClient();
    const { error, count } = await supabase
      .from(table)
      .update({ amount: amount.value, vat_amount: vat.value, ...dateCols, note: input.note.trim() || null, correction_reason: reason }, { count: "exact" })
      .eq("id", billId)
      .is("voided_at", null);
    if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
    if (!count) return { ok: false, error: t.bills.correct.goneOrVoided };
    revalidatePath("/bills/general");
    revalidatePath("/bills/utilities");
    revalidatePath("/management/expenses");
    return { ok: true };
  });
}

/**
 * Voids a bill: it stays on the list, greyed out with its reason, and drops out of the expense figures. `duplicateOf` is the bill this one
 * repeats (the one kept), so the pair is linked; it must be another bill in the same table, and it may not itself be voided.
 */
export async function voidBill(table: BillTable, billId: string, reason: string, duplicateOf: string, requestId: string | null): Promise<ActionResult> {
  return wrapped<object>("bills.voidBill", requestId, async (t) => {
    const e = t.bills.errors;
    if (table !== "general_bills" && table !== "utility_bills") return { ok: false, error: e.failed };
    if (!(await mayChange(table))) return { ok: false, error: e.notAuthorized };
    const why = reason.trim();
    if (!why) return { ok: false, error: t.bills.correct.reasonNeeded };
    if (duplicateOf && duplicateOf === billId) return { ok: false, error: t.bills.correct.notItself };

    const supabase = await createClient();
    if (duplicateOf) {
      const { data: kept } = await supabase.from(table).select("id").eq("id", duplicateOf).is("voided_at", null).maybeSingle<{ id: string }>();
      if (!kept) return { ok: false, error: t.bills.correct.keptGone };
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error, count } = await supabase
      .from(table)
      .update({ voided_at: new Date().toISOString(), voided_by: user?.id ?? null, void_reason: why, duplicate_of: duplicateOf || null }, { count: "exact" })
      .eq("id", billId)
      .is("voided_at", null);
    if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
    if (!count) return { ok: false, error: t.bills.correct.goneOrVoided };
    revalidatePath("/bills/general");
    revalidatePath("/bills/utilities");
    revalidatePath("/management/expenses");
    return { ok: true };
  });
}
