"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, databaseFailure, runWriteAction, type WriteMessages } from "@/lib/action-result";
import { hasTwoStep } from "@/lib/auth/two-step";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { createClient } from "@/lib/supabase/server";

/*
 * Start and stop a UAT refresh (#uatrf t7). The checks here are the courtesy: product_admin_start_uat_refresh() and
 * product_admin_cancel_uat_refresh() (0538) require is_product_admin() AND aal2 themselves and are called through the SIGNED-IN
 * client. The platform console sits outside the card system by Lutan's decision of 2026-11-18 (the product administrators' list),
 * so no card is asked. The press only inserts a run row; the production Worker's refresh cron does the copying.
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

export async function startUatRefresh(requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("uatRefresh.start", write(t), { id: requestId, action: "uatRefresh.start", db: supabase }, async () => {
    const no = await gate(t);
    if (no) return { ok: false, error: no };
    const { error } = await supabase.rpc("product_admin_start_uat_refresh");
    // 23505: one live run at a time is the database's rule (uat_refresh_runs_one_live_idx), whatever the button showed.
    if (error?.code === "23505") return { ok: false, error: t.admin.productAdmin.uatRefresh.alreadyRunning };
    if (error) return databaseFailure("uatRefresh.start", error, t.common);
    revalidatePath("/platform/uat-refresh");
    return { ok: true };
  });
}

export async function continueUatRefresh(requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("uatRefresh.continue", write(t), { id: requestId, action: "uatRefresh.continue", db: supabase }, async () => {
    const no = await gate(t);
    if (no) return { ok: false, error: no };
    const { error } = await supabase.rpc("product_admin_continue_uat_refresh");
    if (error?.code === "23505") return { ok: false, error: t.admin.productAdmin.uatRefresh.alreadyRunning };
    if (error?.code === "22023") return { ok: false, error: t.admin.productAdmin.uatRefresh.nothingToContinue };
    if (error) return databaseFailure("uatRefresh.continue", error, t.common);
    revalidatePath("/platform/uat-refresh");
    return { ok: true };
  });
}

export async function cancelUatRefresh(runId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("uatRefresh.cancel", write(t), { id: requestId, action: "uatRefresh.cancel", db: supabase }, async () => {
    const no = await gate(t);
    if (no) return { ok: false, error: no };
    const { data, error } = await supabase.rpc("product_admin_cancel_uat_refresh", { p_run: runId });
    if (error) return databaseFailure("uatRefresh.cancel", error, t.common);
    if (data === false) return { ok: false, error: t.admin.productAdmin.uatRefresh.notLive };
    revalidatePath("/platform/uat-refresh");
    return { ok: true };
  });
}

export async function clearUatRefreshHistory(requestId: string | null): Promise<ActionResult<{ removed: number }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("uatRefresh.clear", write(t), { id: requestId, action: "uatRefresh.clear", db: supabase }, async () => {
    const no = await gate(t);
    if (no) return { ok: false, error: no };
    // product_admin_clear_uat_refresh_history() (0621) keeps any queued or running run and the most recent one, and returns how many it deleted.
    const { data, error } = await supabase.rpc("product_admin_clear_uat_refresh_history");
    if (error) return databaseFailure("uatRefresh.clear", error, t.common);
    revalidatePath("/platform/uat-refresh");
    return { ok: true, removed: Number(data ?? 0) };
  });
}
