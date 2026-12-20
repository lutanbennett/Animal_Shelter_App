import { countsFrom, historiesFrom, ownHistoryFrom, type DailyTotal, type ShelterCounts, type ShelterHistory } from "./counts";
import { createClient } from "@/lib/supabase/server";

/** #dhlth: the reads behind the graph. Each says it failed (null); a failure is never turned into zeros. 31 days, per the specification. */
export async function readOwnHistory(): Promise<DailyTotal[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("waiting_history", { p_days: 31 });
  if (error) return null;
  return ownHistoryFrom(data as { day: string; total: number }[] | null);
}
export async function readAllHistories(): Promise<ShelterHistory[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("product_admin_waiting_history", { p_days: 31 });
  if (error) return null;
  return historiesFrom(data as { shelter_id: string; day: string; total: number }[] | null);
}
export async function readAllCounts(): Promise<ShelterCounts[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("product_admin_waiting_counts");
  if (error) return null;
  return countsFrom(data as { shelter_id: string; queue: string; waiting: number }[] | null);
}
