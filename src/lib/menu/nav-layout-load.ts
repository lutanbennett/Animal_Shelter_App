import { createClient } from "@/lib/supabase/server";
import { defaultHomes } from "@/lib/menu/hub-pages";
import { EMPTY_LAYOUT, layoutFromRows, type NavLayout } from "@/lib/menu/nav-layout";

/**
 * This login's saved navigation layout, or the empty one (today's default) when it has none or the read fails.
 * Layout only: the rows are read through the login's own policy, and every page they name is re-checked against the
 * login's cards when it is drawn, so nothing here can open a page.
 */
export async function loadNavLayout(supabase?: Awaited<ReturnType<typeof createClient>>): Promise<NavLayout> {
  try {
    const db = supabase ?? (await createClient());
    const { data, error } = await db.from("login_nav_layout").select("route, hub, is_replica");
    if (error || !data) return EMPTY_LAYOUT;
    return layoutFromRows(data, defaultHomes());
  } catch {
    return EMPTY_LAYOUT;
  }
}
