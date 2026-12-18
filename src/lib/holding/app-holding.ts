import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { getCurrentUser } from "@/lib/auth/current-user";
import { holdable, holdAttachment, markConnected, type HeldRecord } from "./email-holding";
import { platformHoldingConfigured } from "./configured";
import type { HoldResult } from "./hold-file";

/**
 * The in-app half of holding (#emhld t6): a file a signed-in person uploaded that was bound for the Bills inbox, kept in the
 * platform's Drive while the shelter's own is disconnected. The caller has already asked the card and made the inbox row as the
 * login (so the database agreed), and removed that row again; this only keeps the file.
 */

/** A failure this can take over: a connection that exists and does not work, where the platform has somewhere to put the file. */
export const holdableUpload = (err: unknown) => holdable(err) && platformHoldingConfigured();

export async function holdBillUpload(file: File, mimeType: string, maintenanceId?: string): Promise<HoldResult> {
  const shelterId = await actingShelterId();
  const user = await getCurrentUser();
  if (!shelterId || !user) throw new Error("holding: no shelter or login");
  const db = createAdminClient({ shelterId });
  return holdAttachment(db, { inbox: "bills", shelterId, from: null, to: null, subject: null, uploadedBy: user.id, maintenanceId }, { messageKey: null, name: file.name, mimeType, content: file, size: file.size });
}

/** A page of a record's file (#emhld t7): the caller has already asked the record's own card and found the record as the login. */
export async function holdRecordUpload(file: File, mimeType: string, record: HeldRecord): Promise<HoldResult> {
  const shelterId = await actingShelterId();
  const user = await getCurrentUser();
  if (!shelterId || !user) throw new Error("holding: no shelter or login");
  const db = createAdminClient({ shelterId });
  return holdAttachment(db, { inbox: "record", shelterId, from: null, to: null, subject: null, uploadedBy: user.id, record }, { messageKey: null, name: file.name, mimeType, content: file, size: file.size });
}

/** The shelter's Drive took an uploaded file, so any disconnection is over. Best effort: the file is already filed. */
export async function markUploadConnected(): Promise<void> {
  try {
    const shelterId = await actingShelterId();
    if (shelterId) await markConnected(createAdminClient({ shelterId }), shelterId);
  } catch (err) {
    console.error(`holding: not marked connected: ${(err as Error).message}`);
  }
}
