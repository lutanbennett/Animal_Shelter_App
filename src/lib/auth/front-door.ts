import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isPlatformHostname, requestHost } from "@/lib/site-hosts";
import { CHOOSER_PATH } from "./chooser-path";
import { frontDoorKeeps } from "./front-door-paths";

/**
 * The platform front door (#fdsgn, docs/decisions/2026-11-28-platform-front-door-signin.md). PLATFORM_HOST maps to no
 * shelter, so a login there holds no role HERE by construction. Sign-in asked only "is there a shelter on the request?"
 * and refused every such login as "this site isn't set up". On the front door the question is instead: is this login a
 * product administrator (the console) or does it hold a role at any shelter (the chooser)? Neither is a card and
 * neither widens anything: /platform and the chooser ask the database again, and the database refuses the rest.
 */

/** Whether this request arrived on the platform front door. The host is the one the Worker sets (requestHost), never passed through from the visitor. */
export async function onFrontDoor(): Promise<boolean> {
  const h = await headers();
  return isPlatformHostname(requestHost((n) => h.get(n)) ?? "");
}


/**
 * Where a role-less login lands on the front door, or null if there is nothing here for it (then it is signed out and
 * told so with `no_platform`, never "site not set up": the site is set up, the account has nothing on it).
 */
export async function frontDoorLanding(supabase: SupabaseClient, next: string | null | undefined): Promise<string | null> {
  const { console: admin, shelters } = await frontDoorAccess(supabase);
  if (admin) return next && frontDoorKeeps(next) ? next : "/platform";
  return shelters ? CHOOSER_PATH : null;
}

/**
 * Both front-door questions, answered independently (#sgnwf): is this login a product administrator (the console), and
 * does it hold a role at any shelter (the chooser)? A login can be both, so the header shows both buttons. Links only:
 * /platform and the chooser ask the database again on arrival, so this answer is never the authority.
 */
export async function frontDoorAccess(supabase: SupabaseClient): Promise<{ console: boolean; shelters: boolean }> {
  const [{ data: admin }, { data: shelters }] = await Promise.all([supabase.rpc("is_product_admin"), supabase.rpc("my_shelters")]);
  return { console: admin === true, shelters: Array.isArray(shelters) && shelters.length > 0 };
}
