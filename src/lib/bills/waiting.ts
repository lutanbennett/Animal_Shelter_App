import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { canUseBills } from "./access";
import type { Permissions } from "@/lib/permissions/can";

/** Cards still waiting for review: neither finalised nor rejected. A recorder's policy counts only their own. */
export async function countBillsWaiting(supabase: SupabaseClient, perms: Permissions | null): Promise<number | undefined> {
  if (!canUseBills(perms)) return undefined;
  const { count } = await supabase.from("bills_inbox").select("id", { count: "exact", head: true }).is("bill_id", null).is("rejected_at", null);
  return count ?? 0;
}
