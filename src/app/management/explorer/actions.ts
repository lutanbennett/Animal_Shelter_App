"use server";

import { refresh } from "next/cache";
import { runWriteAction, type ActionRefusal, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { CHART_TYPES, GRAINS, SUBJECTS, SUBJECT_KEYS } from "@/lib/explorer/spec";
import { dbErrorText } from "@/lib/db-error-text";

const refuse = (error: string): ActionRefusal => ({ ok: false, error });
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export type ViewDefinition = { chartType: string; subject: string; dimension: string; metric: string; time_grain: string; filters: unknown[]; from: string; to: string };

/** Saves the chart settings as a view. A shelter view asks reports.explorer_share, the activity the insert policy asks (0622). */
export async function saveView(scope: "personal" | "shelter", name: string, def: ViewDefinition, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const v = t.management.explorer.views;
  const supabase = await createClient();
  return runWriteAction("explorer.saveView", write(t), { id: requestId, action: "explorer.saveView", db: supabase }, async () => {
    if (scope === "shelter" && !can(await loadPermissions(), "reports.explorer_share")) return refuse(v.notAllowed);
    const n = name.trim();
    if (!n || n.length > 120) return refuse(v.nameRequired);
    const subject = SUBJECT_KEYS.find((s) => s === def.subject);
    if (!subject || !(CHART_TYPES as readonly string[]).includes(def.chartType) || !(GRAINS as readonly string[]).includes(def.time_grain)
      || !(def.metric && (SUBJECTS[subject].metrics as readonly string[]).includes(def.metric))
      || !["none", "time", ...SUBJECTS[subject].dimensions].includes(def.dimension) || !ISO.test(def.from) || !ISO.test(def.to)) return refuse(v.invalid);
    const definition = { chartType: def.chartType, subject, dimension: def.dimension, metric: def.metric, time_grain: def.time_grain, filters: [], from: def.from, to: def.to };
    const { error } = await supabase.from("saved_dashboard_views").insert({ scope, name: n, definition });
    if (error) return refuse(await dbErrorText("management.explorer", error));
    refresh();
    return { ok: true };
  });
}

/** Renames a view. RLS decides who may: the owner for a personal one, a holder of reports.explorer_share for a shelter one. */
export async function renameView(id: string, name: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const v = t.management.explorer.views;
  const supabase = await createClient();
  return runWriteAction("explorer.renameView", write(t), { id: requestId, action: "explorer.renameView", db: supabase }, async () => {
    const n = name.trim();
    if (!UUID.test(id) || !n || n.length > 120) return refuse(v.nameRequired);
    const { data, error } = await supabase.from("saved_dashboard_views").update({ name: n, updated_at: new Date().toISOString() }).eq("id", id).select("id");
    if (error) return refuse(await dbErrorText("management.explorer", error));
    if (!data?.length) return refuse(v.notAllowed);
    refresh();
    return { ok: true };
  });
}

export async function deleteView(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const v = t.management.explorer.views;
  const supabase = await createClient();
  return runWriteAction("explorer.deleteView", write(t), { id: requestId, action: "explorer.deleteView", db: supabase }, async () => {
    if (!UUID.test(id)) return refuse(v.notAllowed);
    const { data, error } = await supabase.from("saved_dashboard_views").delete().eq("id", id).select("id");
    if (error) return refuse(await dbErrorText("management.explorer", error));
    if (!data?.length) return refuse(v.notAllowed);
    refresh();
    return { ok: true };
  });
}
