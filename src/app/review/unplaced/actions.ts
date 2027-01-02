"use server";

// Unplaced documents (#ntmch t1, 0694). Each action calls the one database function that does it, so a person, a loader
// and a later model all go through the same door. The functions ask the cards themselves; the checks here only give a
// plain message first. Placing never writes a bill or a visit: it joins the line to one already recorded.

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, databaseFailure, type ActionResult } from "@/lib/action-result";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const messages = (t: Dictionary) => ({ somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave });

export async function placeUnplacedLine(lineId: string, type: "bill_line" | "clinic_visit", targetId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("unplaced.place", messages(t), { id: requestId, action: "unplaced.place", db: supabase }, async () => {
    const perms = await loadPermissions();
    const needs = type === "bill_line" ? can(perms, "bills.all") : can(perms, "medical.visits", "edit");
    if (!can(perms, "documents.unplaced", "edit") || !needs) return { ok: false, error: t.common.notAllowed };
    if (!UUID.test(lineId) || !UUID.test(targetId)) return { ok: false, error: t.unplacedDocuments.pickOne };
    const { error } = await supabase.rpc("place_unplaced_line", { p_line: lineId, p_type: type, p_target: targetId });
    if (error?.message.includes("already_placed")) return { ok: false, error: t.unplacedDocuments.alreadyPlaced };
    if (error) return databaseFailure("unplaced.place", error, t.common);
    revalidatePath("/review/unplaced");
    return { ok: true };
  });
}

export async function setAsideUnplaced(documentId: string, note: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("unplaced.setAside", messages(t), { id: requestId, action: "unplaced.setAside", db: supabase }, async () => {
    if (!can(await loadPermissions(), "documents.unplaced", "edit")) return { ok: false, error: t.common.notAllowed };
    if (!note.trim()) return { ok: false, error: t.unplacedDocuments.reasonNeeded };
    const { error } = await supabase.rpc("set_aside_unplaced_document", { p_document: documentId, p_note: note.trim().slice(0, 1000) });
    if (error?.message.includes("already_set_aside")) return { ok: false, error: t.unplacedDocuments.alreadySetAside };
    if (error) return databaseFailure("unplaced.setAside", error, t.common);
    revalidatePath("/review/unplaced");
    return { ok: true };
  });
}
