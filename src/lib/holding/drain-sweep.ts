import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { checkDriveConnection } from "@/lib/google/drive";
import { drainHeldFiles } from "./drain-held";

/**
 * #emhld t14: draining on a timer. The filing path and the reconnect callback drain on a request that knows its shelter; a shelter that
 * reconnects by environment credentials, or files nothing after reconnecting, would otherwise wait for its next filing. The Worker's
 * tick asks which shelters have files waiting (shelterIdsWithWaiting), then makes ONE request per shelter carrying x-shelter-id, exactly as
 * the email intake does, so the Drive client acts as that shelter with no new identity. Two passes never file a file twice: the drain files
 * under the held row's own id (docs/decisions/2026-12-18-holding-drain.md). Not a permission.
 */
export const PASS_LIMIT = 10;

export async function shelterIdsWithWaiting(): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from("held_files")
    .select("shelter_id")
    .in("inbox", ["bills", "medical", "record"])
    .is("held_copy_deleted_at", null)
    .limit(1000);
  if (error) throw new Error(`holding sweep: ${error.message}`);
  return [...new Set((data ?? []).map((r) => r.shelter_id as string))];
}

export type DrainPass = { shelterId: string | null; skipped?: string; filed?: number; cleaned?: number; left?: number; failed?: number };

/** Drain the shelter this request is for, if its Drive works now. A still-disconnected shelter is skipped, and nothing is written to its rows. */
export async function drainThisShelter(): Promise<DrainPass> {
  const shelterId = await actingShelterId();
  if (!shelterId) return { shelterId: null, skipped: "no shelter on the request" };
  const check = await checkDriveConnection();
  if (!check.ok) return { shelterId, skipped: `Drive not connected: ${check.detail.slice(0, 200)}` };
  const db = createAdminClient({ shelterId });
  const { error } = await db.rpc("mark_drive_connected", { p_shelter: shelterId });
  if (error) console.error(`holding sweep: not marked connected: ${error.message}`);
  return { shelterId, ...(await drainHeldFiles(db, shelterId, PASS_LIMIT)) };
}
