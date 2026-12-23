"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, runWriteAction, type WriteMessages } from "@/lib/action-result";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { createClient } from "@/lib/supabase/server";
import { routeFor } from "@/lib/permissions/routes";
import { defaultHomes } from "@/lib/menu/hub-pages";
import { layoutFromRows, rowsFromLayout, type LayoutRow } from "@/lib/menu/nav-layout";

/**
 * Save this login's own navigation layout (#nvsix t7) on the 0612 table. Any signed-in login may arrange its own menu: the rows
 * are layout only and every page they name is re-checked against the login's cards when drawn, so this widens nothing. The
 * table's policy lets a login touch only its own rows. The saved layout is REPLACED whole (an empty one is Reset), and passes
 * through the model first, so a row the model would refuse (a second original, a replica in its own home box) is never written.
 */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

export async function saveNavLayout(requestId: string, rows: LayoutRow[]): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("account.saveNavLayout", write(t), { id: requestId, action: "account.saveNavLayout", db: supabase }, async () => {
    const failed = { ok: false as const, error: t.account.navLayout.failed };
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !Array.isArray(rows) || rows.length > 200) return failed;
    const clean = rowsFromLayout(
      layoutFromRows(rows.filter((r) => r && typeof r.route === "string" && !!routeFor(r.route)), defaultHomes()),
    );
    const del = await supabase.from("login_nav_layout").delete().eq("user_id", user.id);
    if (del.error) return failed;
    if (clean.length > 0) {
      const ins = await supabase.from("login_nav_layout").insert(clean.map((r) => ({ ...r, user_id: user.id })));
      if (ins.error) return failed;
    }
    revalidatePath("/", "layout");
    return { ok: true };
  });
}
