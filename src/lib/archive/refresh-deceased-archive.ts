import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { archiveDeceasedResident } from "./archive-deceased-resident";

/**
 * After one of the edits a deceased resident's record still allows (bio
 * and photos, 0052), the summary PDF and offline index in Drive are
 * stale, so they are regenerated in place. archiveDeceasedResident() is
 * idempotent — the folder move no-ops and both files are replaced — so
 * this is just that, gated on the resident actually being deceased and
 * already archived. A resident whose first archive never completed keeps
 * the hub's Retry button as the way to produce it.
 *
 * Best effort: the edit itself has already been saved, and a Drive hiccup
 * shouldn't fail it. The stale files are overwritten on the next edit or
 * Retry. Returns the outcome for callers that want to surface it.
 */
export async function refreshDeceasedArchiveIfNeeded(
  supabase: SupabaseClient,
  t: Dictionary,
  residentId: string,
): Promise<{ refreshed: boolean; error?: string; photoMissing?: boolean }> {
  const [{ data: state }, { data: resident }] = await Promise.all([
    supabase
      .from("resident_current_state")
      .select("is_deceased")
      .eq("resident_id", residentId)
      .limit(1)
      .returns<{ is_deceased: boolean }[]>(),
    supabase
      .from("residents")
      .select("deceased_archived_at")
      .eq("id", residentId)
      .limit(1)
      .returns<{ deceased_archived_at: string | null }[]>(),
  ]);
  if (!state?.[0]?.is_deceased || !resident?.[0]?.deceased_archived_at) {
    return { refreshed: false };
  }

  const result = await archiveDeceasedResident(supabase, t, residentId);
  if ("error" in result) return { refreshed: false, error: result.error };
  return { refreshed: true, photoMissing: result.photoMissing };
}

/**
 * The same refresh for the residents a batch touched (#dclck t5, Photos to approve). One read picks out the dead, so a
 * long batch of living animals costs one query. True when any archive could not be refreshed.
 */
export async function refreshDeceasedArchives(supabase: SupabaseClient, t: Dictionary, residentIds: string[]): Promise<boolean> {
  if (residentIds.length === 0) return false;
  const { data, error } = await supabase
    .from("resident_current_state")
    .select("resident_id")
    .in("resident_id", [...new Set(residentIds)])
    .eq("is_deceased", true)
    .returns<{ resident_id: string }[]>();
  if (error) return true;
  let failed = false;
  for (const { resident_id } of data ?? []) {
    const result = await refreshDeceasedArchiveIfNeeded(supabase, t, resident_id);
    if (result.error) failed = true;
  }
  return failed;
}
