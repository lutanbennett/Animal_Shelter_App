import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { refuseFor } from "@/lib/auth/require-role";
import { can, type Permissions } from "./can";
import { loadPermissions } from "./load";
import type { Level, LevelKey, ReadOnlyKey, YesNoKey } from "./catalogue";
import { opensAnyInHub, type HubPageKey } from "@/lib/menu/hub-pages";
import { loadNavLayout } from "@/lib/menu/nav-layout-load";
import { canOpen, opensAnyIn, routeFor, type Section } from "./routes";

/**
 * The page guard: one activity, one guard, no role name anywhere (§8).
 * Signed out → /login; not allowed → the in-app no-access page (refuse()).
 * Returns what the page needs so it does not look them up again.
 *
 *   const { supabase, perms } = await requirePermission("stock.count");
 *   const { supabase, perms } = await requirePermission("medical.weight", "read");
 *
 * A server action does not use this: a redirect from inside a form
 * submission is not a refusal anyone reads. It returns its own wording:
 *
 *   if (!can(await loadPermissions(), "stock.count")) return { ok: false, error: e.notAuthorized };
 */
export async function requirePermission(activity: YesNoKey): Promise<Guarded>;
export async function requirePermission(activity: LevelKey, level: Level): Promise<Guarded>;
/** A Read/None activity (kind "readonly"): "read" is the only level it has. */
export async function requirePermission(activity: ReadOnlyKey, level: "read"): Promise<Guarded>;
export async function requirePermission(activity: YesNoKey | LevelKey | ReadOnlyKey, level?: Level): Promise<Guarded> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const perms = await loadPermissions();
  if (!perms || !can(perms, activity as LevelKey, level ?? "edit")) refuseFor(perms);

  return { supabase, user, perms };
}

/**
 * The guard for a page two activities open: either one is enough. Used by /photos/add, which a login that may
 * add photos anywhere (photos.resident_add) and a login that may add Shelter photos only (photos.shelter_add) both open.
 * The route registry names the second as alsoActivity, and check-permission-catalogue.mjs fails when they disagree.
 */
export async function requireAnyPermission(activities: readonly YesNoKey[]): Promise<Guarded> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const perms = await loadPermissions();
  if (!perms || !activities.some((a) => can(perms, a))) refuseFor(perms);

  return { supabase, user, perms };
}

/**
 * The guard for a page whose registry entry says who opens it: it asks canOpen on that entry, so the page and the entry
 * are one list (alsoActivity, anyOf). check-permission-catalogue.mjs requires this call on an entry with anyOf.
 */
export async function requireRoute(path: string): Promise<Guarded> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const perms = await loadPermissions();
  const route = routeFor(path);
  if (!perms || !route || !canOpen(perms, route)) refuseFor(perms);

  return { supabase, user, perms };
}

/**
 * The guard for a landing page (Operations, Management, Settings): a page that is a grid
 * of the pages in its section, so it has no activity of its own. It opens for whoever may open at
 * least one page the route registry puts in `section` (sectionOf: the entry's own `section`, else
 * its URL), and the grid then shows only the tiles that person may open.
 * Signed out → /login; nothing to open → refused, as every guard here refuses.
 *
 *   const { perms } = await requireAnyPageIn("management");
 */
export async function requireAnyPageIn(section: Section): Promise<Guarded> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const perms = await loadPermissions();
  if (!perms || !opensAnyIn(perms, section)) refuseFor(perms);

  return { supabase, user, perms };
}

type Guarded = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: { id: string };
  perms: Permissions;
};

/**
 * The guard for a subject hub page (/hub/<key>, #nvsix t2): it opens for anyone who opens at least one page under it, the
 * same test the hub's tiles are drawn by, so a hub never opens onto an empty grid.
 */
export async function requireAnyPageInHub(key: HubPageKey): Promise<Guarded> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const perms = await loadPermissions();
  if (!perms || !opensAnyInHub(perms, key, await loadNavLayout(supabase))) refuseFor(perms);

  return { supabase, user, perms };
}
