import { createClient } from "@/lib/supabase/server";
import { holdingFacts, type HeldSummaryRow, type HoldingFacts } from "./notice";

/**
 * The waiting count for the shelter being served, through held_files_summary() (0561). That function asks is_admin() (Admin sits
 * outside the card system), so it answers only an Admin and nothing for anyone else: no card is involved. Null for a non-Admin.
 */
export async function getHeldSummary(): Promise<HoldingFacts | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("held_files_summary");
  const row = (data as HeldSummaryRow[] | null)?.[0];
  return row ? holdingFacts(row) : null;
}
