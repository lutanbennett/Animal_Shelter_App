"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { dbRefusal } from "@/lib/db-refusal";
import { runWriteAction, type ActionResult } from "@/lib/action-result";

// Repaying people (#stexp, 0553). Both writes ask bills.reimburse, as remit_bills() and undo_bill_remittance() do.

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

function revalidate() {
  revalidatePath("/bills/owed");
  revalidatePath("/bills/list");
}

export type RepaymentInput = { kind: "user" | "contact"; payeeId: string; billIds: string[]; paidOn: string; note: string; expected: number };

export async function remitBills(input: RepaymentInput, requestId: string | null): Promise<ActionResult<{ id: string }>> {
  return wrapped<{ id: string }>("bills.remit", requestId, async (t) => {
    if (!can(await loadPermissions(), "bills.reimburse")) return { ok: false, error: t.refusals["remittance.not_allowed"]() };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("remit_bills", {
      p_bill_ids: input.billIds,
      p_user_id: input.kind === "user" ? input.payeeId : null,
      p_contact_id: input.kind === "contact" ? input.payeeId : null,
      p_paid_on: input.paidOn || null,
      p_note: input.note,
      p_expected: input.expected,
    });
    if (error) return { ok: false, error: dbRefusal("bills.remit", error, t).error };
    revalidate();
    return { ok: true, id: data as string };
  });
}

export async function undoRemittance(id: string, reason: string, requestId: string | null): Promise<ActionResult> {
  return wrapped("bills.undoRemittance", requestId, async (t) => {
    if (!can(await loadPermissions(), "bills.reimburse")) return { ok: false, error: t.refusals["remittance.not_allowed"]() };
    const supabase = await createClient();
    const { error } = await supabase.rpc("undo_bill_remittance", { p_id: id, p_reason: reason });
    if (error) return { ok: false, error: dbRefusal("bills.undoRemittance", error, t).error };
    revalidate();
    return { ok: true };
  });
}
