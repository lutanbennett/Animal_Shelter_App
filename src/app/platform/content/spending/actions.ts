"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, databaseFailure, runWriteAction, type WriteMessages } from "@/lib/action-result";
import { hasTwoStep } from "@/lib/auth/two-step";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { createClient } from "@/lib/supabase/server";
import { costDraftError, type Cost } from "@/lib/site/spending";

/*
 * The project's own cost record (#cstrn). The checks here are the courtesy: both database functions (0503) require
 * is_product_admin() AND aal2 themselves, and are called through the SIGNED-IN client. Who may use this is the product
 * administrators' list, not a card (Lutan, 2026-12-08, docs/decisions/2026-12-08-spending-tally.md).
 */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

async function gate(t: Dictionary): Promise<string | null> {
  const e = t.admin.productAdmin.errors;
  if (!(await isProductAdmin())) return e.notProductAdmin;
  if (!(await hasTwoStep())) return e.needsTwoStep;
  return null;
}

function revalidate() {
  revalidatePath("/platform/content/spending");
  revalidatePath("/platform/spending");
}

/** One cost with all its rates, written together. A blank `id` adds a new cost. */
export async function savePlatformCost(cost: Cost, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("platformCost.save", write(t), { id: requestId, action: "platformCost.save", db: supabase }, async () => {
    const no = await gate(t);
    if (no) return { ok: false, error: no };
    const bad = costDraftError(cost);
    if (bad) return { ok: false, error: t.admin.productAdmin.content.spendingEditor.errors[bad] };
    const { error } = await supabase.rpc("product_admin_save_platform_cost", {
      p_cost: {
        id: cost.id,
        name: cost.name,
        kind: cost.kind,
        period_months: cost.kind === "recurring" ? cost.periodMonths : null,
        currency: cost.currency,
        rates: cost.rates.map((r) => ({ amount: r.amount, starts_on: r.startsOn, ends_on: cost.kind === "recurring" ? r.endsOn : null, approximate: r.approximate })),
      },
    });
    if (error) return databaseFailure("platformCost.save", error, t.common);
    revalidate();
    return { ok: true };
  });
}

export async function deletePlatformCost(id: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("platformCost.delete", write(t), { id: requestId, action: "platformCost.delete", db: supabase }, async () => {
    const no = await gate(t);
    if (no) return { ok: false, error: no };
    const { error } = await supabase.rpc("product_admin_delete_platform_cost", { p_id: id });
    if (error) return databaseFailure("platformCost.delete", error, t.common);
    revalidate();
    return { ok: true };
  });
}
