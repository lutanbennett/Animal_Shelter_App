import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { can, type Permissions } from "@/lib/permissions/can";

/** Medical documents still waiting to be filed or set aside (#mdocs): the number on the triage tile. */
export async function countMedicalWaiting(supabase: SupabaseClient, perms: Permissions | null): Promise<number | undefined> {
  if (!can(perms, "medical.triage")) return undefined;
  const { count } = await supabase.from("medical_inbox").select("id", { count: "exact", head: true }).is("filed_at", null).is("set_aside_at", null);
  return count ?? 0;
}
