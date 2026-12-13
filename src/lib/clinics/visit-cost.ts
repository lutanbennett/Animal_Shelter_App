import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * A visit's cost is what the standing bill lines naming it add up to, or the figure typed before bills carried it
 * (#bdsln step 6). Reading a bill asks bills.all, so the database does the sum for anyone with medical.visits.
 */
export async function withVisitCosts<V extends { id: string; cost: number | string | null }>(supabase: SupabaseClient, visits: V[]): Promise<V[]> {
  if (visits.length === 0) return visits;
  const { data, error } = await supabase.rpc("clinic_visit_costs", { p_visits: visits.map((v) => v.id) });
  if (error) throw new Error(error.message);
  const costs = new Map(((data ?? []) as { visit_id: string; cost: number | null }[]).map((r) => [r.visit_id, r.cost]));
  return visits.map((v) => (costs.has(v.id) ? { ...v, cost: costs.get(v.id) ?? null } : v));
}
