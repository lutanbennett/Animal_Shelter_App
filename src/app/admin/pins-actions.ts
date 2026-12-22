"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, runWriteAction, type WriteMessages } from "@/lib/action-result";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { createClient } from "@/lib/supabase/server";
import { loadPermissions } from "@/lib/permissions/load";
import { routeFor } from "@/lib/permissions/routes";

/**
 * Admin's pinned cards and recently used pages (#ainav t2, t3) on the 0598 tables. The tables' own policies already
 * refuse anyone who is not Admin; the isAdmin check here is the courtesy that stops a non-Admin writing a row at all.
 * A pin stores the CARD KEY; it is drawn again through cardTile() at render, so a stored row is never a door.
 */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

export async function setPin(requestId: string, cardKey: string, pinned: boolean): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("admin.setPin", write(t), { id: requestId, action: "admin.setPin", db: supabase }, async () => {
    const perms = await loadPermissions();
    if (!perms?.isAdmin || typeof cardKey !== "string" || cardKey.length === 0 || cardKey.length > 100) {
      return { ok: false, error: t.admin.landing.pins.failed };
    }
    if (pinned) {
      const { error } = await supabase.from("login_pins").upsert({ card_key: cardKey }, { onConflict: "user_id,card_key", ignoreDuplicates: true });
      if (error) return { ok: false, error: error.message.includes("login_pins_full") ? t.admin.landing.pins.full : t.admin.landing.pins.failed };
    } else {
      const { error } = await supabase.from("login_pins").delete().eq("card_key", cardKey);
      if (error) return { ok: false, error: t.admin.landing.pins.failed };
    }
    revalidatePath("/admin");
    return { ok: true };
  });
}

/**
 * Note a visit to a registry page. Called from the browser after the page has drawn, so it never delays a render. It is one
 * upsert (a revisit refreshes the time) and an idempotent one, so a replay is harmless and it is not claimed as a write request.
 * Anything not in the route registry, and /admin itself, is ignored.
 */
export async function recordVisit(path: string): Promise<void> {
  if (typeof path !== "string" || path === "/admin" || !routeFor(path)) return;
  const perms = await loadPermissions();
  if (!perms?.isAdmin) return;
  const supabase = await createClient();
  await supabase.from("login_recent_visits").upsert({ route: path, visited_at: new Date().toISOString() }, { onConflict: "user_id,route" });
}
