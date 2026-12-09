import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/**
 * The live roles Who does what shows, shared by the cards page and the Details grid.
 * roles, role_permissions and role_cards are readable by Admin alone, and Management opens these
 * pages too, so they are read with the service role after the page's guard. Nothing in them is secret: it is the
 * shelter's own role settings, which these two may see by the backlog item.
 */
export type Role = { id: string; key: string; name: string; nameTh: string | null; kind: string };

/** Management first (the Director by day); the doctor last, whose column the clinic rule decides; the rest by kind, then name. */
function columnOrder(a: Role, b: Role): number {
  const rank = (r: Role) => (r.key === "management" ? 0 : r.key === "doctor" ? 3 : r.kind === "custom" ? 1 : 2);
  return rank(a) - rank(b) || a.name.localeCompare(b.name);
}

export function roleName(role: Pick<Role, "key" | "name" | "nameTh">, t: Dictionary, locale: string): string {
  if (locale !== "th") return role.name;
  return role.nameTh ?? (t.admin.security.roles as Record<string, string>)[role.key] ?? role.name;
}

/** Names for the refusal: the login's email, else its id. Read with the service role; only an Admin reaches here. */
export async function holderNames(ids: string[]): Promise<string[]> {
  const admin = createAdminClient();
  // Only logins holding a role in the acting shelter are named (the service role sees every shelter).
  const shelterId = await actingShelterId();
  if (!shelterId) return [];
  const { data: here } = await admin.from("user_roles").select("user_id").eq("shelter_id", shelterId).in("user_id", ids);
  const inShelter = new Set((here ?? []).map((r) => r.user_id as string));
  const out: string[] = [];
  for (const id of ids.filter((i) => inShelter.has(i))) {
    const { data } = await admin.auth.admin.getUserById(id);
    out.push(data.user?.email ?? id);
  }
  return out;
}

export async function loadRoles(): Promise<Role[]> {
  // Roles are per-shelter rows: only the acting shelter's, and none when there is no shelter.
  const shelterId = await actingShelterId();
  if (!shelterId) return [];
  const { data, error } = await createAdminClient()
    .from("roles")
    .select("id, key, name, labels, kind")
    .eq("shelter_id", shelterId)
    .neq("kind", "fixed");
  if (error) throw new Error(`Who does what: ${error.message}`);
  return (data ?? [])
    .map((r) => ({ id: r.id as string, key: r.key as string, name: r.name as string, nameTh: (r.labels as Record<string, Record<string, string>> | null)?.name?.th ?? null, kind: r.kind as string }))
    .sort(columnOrder);
}
