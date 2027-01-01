import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";

/**
 * The ledger behind a shelter's storage gauge (drive_file_sizes, 0496, #shqta). DriveClient calls these after Drive has
 * already done the work, so every failure is swallowed and logged: a gauge must never be why an upload or delete fails.
 */
export async function recordFileSize(driveFileId: string, sizeBytes: number): Promise<void> {
  if (!driveFileId || !Number.isFinite(sizeBytes) || sizeBytes < 0) return;
  try {
    const shelterId = await actingShelterId();
    if (!shelterId) return;
    const { error } = await createAdminClient({ shelterId })
      .from("drive_file_sizes")
      .upsert({ drive_file_id: driveFileId, shelter_id: shelterId, size_bytes: sizeBytes }, { onConflict: "drive_file_id" });
    if (error) console.warn("storage ledger: size not recorded", error.message);
  } catch (err) {
    console.warn("storage ledger: size not recorded", err instanceof Error ? err.message : err);
  }
}

/** forgetFileSize for many at once (a binned folder's contents), two hundred ids a request. */
export async function forgetFileSizes(driveFileIds: string[]): Promise<void> {
  try {
    const admin = createAdminClient();
    for (let i = 0; i < driveFileIds.length; i += 200) {
      const { error } = await admin.from("drive_file_sizes").delete().in("drive_file_id", driveFileIds.slice(i, i + 200));
      if (error) console.warn("storage ledger: sizes not removed", error.message);
    }
  } catch (err) {
    console.warn("storage ledger: sizes not removed", err instanceof Error ? err.message : err);
  }
}

export async function forgetFileSize(driveFileId: string): Promise<void> {
  try {
    const { error } = await createAdminClient().from("drive_file_sizes").delete().eq("drive_file_id", driveFileId);
    if (error) console.warn("storage ledger: size not removed", error.message);
  } catch (err) {
    console.warn("storage ledger: size not removed", err instanceof Error ? err.message : err);
  }
}
