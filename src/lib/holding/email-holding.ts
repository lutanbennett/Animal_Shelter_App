import type { SupabaseClient } from "@supabase/supabase-js";
import { DriveNotConnectedError, getPlatformDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { ensureHoldingFolder } from "@/lib/google/holding-folder";
import { platformFolderId } from "@/lib/google/shelter-drive-decide";
import { drainHeldFiles } from "./drain-held";
import { holdFile, refusalFromMessage, type HeldItem, type HoldResult } from "./hold-file";

/**
 * Holding an emailed attachment or an in-app upload (#emhld t2 and t6, docs/decisions/2026-12-17-holding-area-schema.md). `db` is the route's service-role client;
 * the copy is written with the PLATFORM's Google account only.
 */

/** Disconnected, not never connected. */
export const holdable = (err: unknown) => err instanceof DriveNotConnectedError && !err.neverConnected;

/** What arrival established about a bill's sender (#emhld t11); the drain puts it on the card as the live path would have. */
export type HeldBill = { supplierId: string | null; senderCheck: string | null; authResults: string | null; receivedAt: string | null };
/** What a held in-app file completes (#emhld t7, t13): a record page, or a maintenance job's receipt (bills only). */
export type HeldRecord =
  | { type: "clinic_visit" | "blood_test" | "procedure" | "bill" | "bill_inbox"; id: string; date: string | null; note: string | null }
  | { type: "maintenance_job"; id: string; date: string | null; note: string | null; phase: "before" | "after" }
  | { type: "resident_photo"; id: string; date: string; note: string | null; folder: string; profile: boolean }
  /** A photo with no resident (0587): id is its enclosure, or null; zoneId is the zone when there is no enclosure, folder its type (0679). */
  | { type: "pending_photo"; id: string | null; zoneId: string | null; folder: string; date: string; note: null };
type Email = {
  inbox: "bills" | "medical" | "record"; shelterId: string; from: string | null; to: string | null; subject: string | null; uploadedBy?: string; bill?: HeldBill;
  maintenanceId?: string; record?: HeldRecord;
};

/** Already held (waiting or since filed), so a redelivery is not filed a second time. */
export async function isHeld(db: SupabaseClient, shelterId: string, inbox: Email["inbox"], messageKey: string): Promise<boolean> {
  const { data } = await db.from("held_files").select("id").eq("shelter_id", shelterId).eq("inbox", inbox).eq("email_message_id", messageKey).limit(1);
  return !!data?.length;
}

/** The shelter's Drive took a file: end any disconnection. Best effort; the file is already where it belongs. */
export async function markConnected(db: SupabaseClient, shelterId: string): Promise<void> {
  const { error } = await db.rpc("mark_drive_connected", { p_shelter: shelterId });
  if (error) console.error(`holding: not marked connected: ${error.message}`);
  // A working connection is the moment to file what waited (#emhld t3). A few at a time; the rest go on the next filing or reconnect.
  try {
    await drainHeldFiles(db, shelterId);
  } catch (err) {
    console.error(`holding: drain stopped: ${(err as Error).message}`);
  }
}

export async function holdAttachment(db: SupabaseClient, email: Email, item: HeldItem): Promise<HoldResult> {
  const { shelterId, inbox } = email;
  const must = <T>(r: { data: T; error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  return holdFile(item, {
    alreadyHeld: (key) => isHeld(db, shelterId, inbox, key),
    state: async () => {
      const since = must(await db.rpc("mark_drive_disconnected", { p_shelter: shelterId })) as string;
      const holding = must(await db.from("drive_holding").select("cap_bytes").eq("shelter_id", shelterId).single()) as { cap_bytes: number };
      const waiting = must(await db.from("held_files").select("size_bytes").eq("shelter_id", shelterId).is("filed_at", null)) as { size_bytes: number }[];
      return { disconnectedSince: since, capBytes: Number(holding.cap_bytes), waitingBytes: waiting.reduce((sum, f) => sum + Number(f.size_bytes), 0) };
    },
    upload: async (file) => {
      const drive = getPlatformDriveClient();
      const shelter = must(await db.from("shelters").select("key").eq("id", shelterId).single()) as { key: string };
      const readFolder = async () =>
        (must(await db.from("drive_holding").select("holding_folder_id").eq("shelter_id", shelterId).single()) as { holding_folder_id: string | null }).holding_folder_id;
      const folderId = await ensureHoldingFolder(shelter.key, platformFolderId(), {
        read: readFolder,
        createFolder: async (name, parentId) => ({ id: (await drive.createFolder(name, parentId)).id }),
        saveIfUnset: async (made) => {
          must(await db.from("drive_holding").update({ holding_folder_id: made }).eq("shelter_id", shelterId).is("holding_folder_id", null));
          return (await readFolder()) ?? made;
        },
      });
      return uploadImageToFolder(drive, folderId, { name: file.name, mimeType: file.mimeType, content: file.content });
    },
    insert: async (file, platformFileId) => {
      const { error } = await db.from("held_files").insert({
        shelter_id: shelterId,
        inbox,
        uploaded_by: email.uploadedBy ?? null,
        email_from: email.from,
        email_to: email.to,
        email_subject: email.subject,
        email_message_id: file.messageKey,
        supplier_id: email.bill?.supplierId ?? null,
        email_sender_check: email.bill?.senderCheck ?? null,
        email_auth_results: email.bill?.authResults ?? null,
        email_received_at: email.bill?.receivedAt ?? null,
        maintenance_id: email.maintenanceId ?? null,
        record_owner_type: email.record?.type ?? null,
        record_owner_id: email.record?.id ?? null,
        record_date: email.record?.date ?? null,
        record_note: email.record?.note ?? null,
        record_folder: email.record?.type === "resident_photo" || email.record?.type === "pending_photo" ? email.record.folder : null,
        record_zone_id: email.record?.type === "pending_photo" ? email.record.zoneId : null,
        record_phase: email.record?.type === "maintenance_job" ? email.record.phase : null,
        record_profile: email.record?.type === "resident_photo" ? email.record.profile : false,
        file_name: file.name,
        mime_type: file.mimeType,
        size_bytes: file.size,
        platform_file_id: platformFileId,
      });
      if (!error) return "held";
      if (error.code === "23505") return "already";
      const refusal = refusalFromMessage(error.message);
      if (refusal) return refusal;
      throw new Error(error.message);
    },
    remove: (id) => getPlatformDriveClient().deleteFile(id),
  });
}
