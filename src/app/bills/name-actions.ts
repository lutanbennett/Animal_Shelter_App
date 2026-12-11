"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, type ActionResult } from "@/lib/action-result";

// Naming a filed general bill, or marking that its receipt carries no name (#bedit). Asks what general_bills_update asks (0520):
// bills.general AND bills.correct. The pair "supplier set and no-name flag set" is a contradiction (docs/decisions/2026-12-11-bills-no-name-flag.md),
// so it is made impossible here: a supplier always writes the flag false, and the flag always writes the supplier null.

/** `accountId` set names the bill; empty with `noName` true marks the receipt as nameless; both empty puts it back in the queue. */
export async function setBillSupplier(billId: string, accountId: string, noName: boolean, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<object>(
    "bills.setBillSupplier",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "bills.setBillSupplier", db: supabase },
    async () => {
      const e = t.bills.errors;
      const perms = await loadPermissions();
      if (!can(perms, "bills.general") || !can(perms, "bills.correct")) return { ok: false, error: e.notAuthorized };
      const account = accountId || null;
      if (account) {
        const { data: found } = await supabase.from("bill_accounts").select("id").eq("id", account).maybeSingle<{ id: string }>();
        if (!found) return { ok: false, error: e.failed };
      }
      const { error, count } = await supabase
        .from("general_bills")
        .update({ account_id: account, no_name_on_receipt: account ? false : noName }, { count: "exact" })
        .eq("id", billId)
        .is("voided_at", null);
      if (error) return { ok: false, error: `${e.failed}: ${error.message}` };
      if (!count) return { ok: false, error: t.bills.correct.goneOrVoided };
      revalidatePath("/bills/general");
      return { ok: true };
    },
  );
}
