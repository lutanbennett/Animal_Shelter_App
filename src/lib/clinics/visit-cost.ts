import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * A visit's cost is what the standing bill lines naming it add up to, or null when none does (#bdsln t17).
 * Reading a bill asks bills.all, so the database does the sum for anyone with medical.visits.
 */
export async function withVisitCosts<V extends { id: string }>(supabase: SupabaseClient, visits: V[]): Promise<(V & { cost: number | null })[]> {
  if (visits.length === 0) return [];
  const { data, error } = await supabase.rpc("clinic_visit_costs", { p_visits: visits.map((v) => v.id) });
  if (error) throw new Error(error.message);
  const costs = new Map(((data ?? []) as { visit_id: string; cost: number | null }[]).map((r) => [r.visit_id, r.cost]));
  return visits.map((v) => ({ ...v, cost: costs.get(v.id) ?? null }));
}
