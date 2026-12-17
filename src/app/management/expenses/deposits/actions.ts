"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { dbRefusal } from "@/lib/db-refusal";

/** close_deposit() (0554) is the only writer and asks bills.deposit_close itself. */
export async function closeDeposit(billId: string, kindId: string, reason: string, expected: number, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction(
    "bills.closeDeposit",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "bills.closeDeposit", db: supabase },
    async () => {
      if (!can(await loadPermissions(), "bills.deposit_close")) return { ok: false, error: t.refusals["deposit.close_not_allowed"]() };
      const { error } = await supabase.rpc("close_deposit", { p_bill: billId, p_kind: kindId || null, p_reason: reason, p_expected: expected });
      if (error) return dbRefusal("bills.closeDeposit", error, t);
      revalidatePath("/management/expenses");
      revalidatePath("/management/expenses/deposits");
      revalidatePath("/bills/list");
      return { ok: true };
    },
  );
}
