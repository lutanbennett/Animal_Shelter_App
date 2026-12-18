import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DriveApiError, getDriveClient, getPlatformDriveClient, ensureBillsFolder, ensureMedicalInboxFolder, uploadImageToFolder } from "@/lib/google/drive";
import { uploadFileName } from "@/lib/google/drive-names";
import { billAttachmentDate, billFolderPath, billNameDate, postedBillDate } from "@/lib/bills/date-precision";
import { drainOne, type DrainOutcome, type HeldRow } from "./drain-core";

/**
 * Draining the holding area (#emhld t3, docs/decisions/2026-12-18-holding-drain.md): on reconnect, each waiting file moves from the
 * platform's Drive into the shelter's own and its triage inbox, once, and the held copy goes only after that. Called with the shelter's
 * Drive working (the acting identity is the request's shelter), so a failure here is a Drive failure and the file simply waits.
 */
type Row = HeldRow & {
  shelter_id: string; received_at: string; email_from: string | null; email_to: string | null; email_subject: string | null; email_message_id: string | null;
  uploaded_by: string | null; file_name: string | null; mime_type: string | null; size_bytes: number;
  supplier_id: string | null; email_sender_check: string | null; email_auth_results: string | null; email_received_at: string | null;
};

const isGone = (err: unknown) => err instanceof DriveApiError && err.status === 404;

export async function drainHeldFiles(db: SupabaseClient, shelterId: string, limit = 3): Promise<Record<DrainOutcome, number>> {
  const total: Record<DrainOutcome, number> = { filed: 0, cleaned: 0, left: 0, failed: 0 };
  const { data, error } = await db
    .from("held_files")
    .select("*")
    .eq("shelter_id", shelterId)
    .in("inbox", ["bills", "medical"])
    .is("held_copy_deleted_at", null)
    .order("received_at")
    .limit(limit);
  if (error) throw new Error(`holding drain: ${error.message}`);
  const platform = getPlatformDriveClient();
  const shelterDrive = getDriveClient();
  for (const row of (data ?? []) as Row[]) {
    const mark = (patch: Record<string, unknown>) => async () => {
      const { error: e } = await db.from("held_files").update(patch).eq("id", row.id);
      if (e) throw new Error(e.message);
    };
    const outcome = await drainOne(row, {
      download: async (id) => {
        const d = await platform.downloadFile(id);
        return new Blob([d.body], { type: row.mime_type ?? d.contentType });
      },
      fileIntoInbox: async (_r, content) => {
        const mimeType = row.mime_type ?? "application/octet-stream";
        const name = row.file_name ?? "file";
        if (row.inbox === "bills") {
          const billDate = postedBillDate(null, null, row.received_at.slice(0, 10))!;
          // The same card the live email path makes, plus the sender result recorded on arrival (0565). The card takes the held row's id.
          const { error: e } = await db.from("bills_inbox").insert({
            id: row.id,
            shelter_id: shelterId,
            source: row.email_message_id || !row.uploaded_by ? "email" : "app",
            taken_by: row.email_message_id ? null : row.uploaded_by,
            email_from: row.email_from,
            email_subject: row.email_subject,
            email_received_at: row.email_received_at,
            email_message_id: row.email_message_id,
            supplier_id: row.supplier_id,
            email_sender_check: row.email_sender_check,
            email_auth_results: row.email_auth_results,
          });
          if (e && e.code !== "23505") throw new Error(e.message);
          const { data: have } = await db.from("attachments").select("id").eq("owner_type", "bill_inbox").eq("owner_id", row.id).limit(1);
          if (have?.length) return;
          const folderId = await ensureBillsFolder(shelterDrive, billFolderPath(billDate));
          const fileName = uploadFileName({ type: "Bill", originalName: name, ...billNameDate(billDate) });
          const driveFileId = await uploadImageToFolder(shelterDrive, folderId, { name: fileName, mimeType, content });
          const { error: ae } = await db.from("attachments").insert({ owner_type: "bill_inbox", owner_id: row.id, drive_file_id: driveFileId, file_name: fileName, date_taken: billAttachmentDate(billDate), uploaded_by: row.uploaded_by });
          if (ae) {
            await shelterDrive.deleteFile(driveFileId).catch(() => {});
            throw new Error(ae.message);
          }
          return;
        }
        const { data: have } = await db.from("medical_inbox").select("id").eq("id", row.id).limit(1);
        if (have?.length) return;
        const folderId = await ensureMedicalInboxFolder(shelterDrive, row.received_at.slice(0, 7));
        const driveFileId = await uploadImageToFolder(shelterDrive, folderId, { name, mimeType, content });
        const bytes = new Uint8Array(await content.arrayBuffer());
        const { error: me } = await db.from("medical_inbox").insert({
          id: row.id, shelter_id: shelterId, source: row.email_message_id ? "email" : "app", received_at: row.received_at,
          email_from: row.email_from, email_to: row.email_to, email_subject: row.email_subject, email_message_id: row.email_message_id,
          drive_file_id: driveFileId, file_name: name, mime_type: mimeType, size_bytes: row.size_bytes,
          fields: { sha256: createHash("sha256").update(bytes).digest("hex") },
        });
        if (me) {
          await shelterDrive.deleteFile(driveFileId).catch(() => {});
          if (me.code !== "23505") throw new Error(me.message);
        }
      },
      markFiled: () => mark({ filed_at: new Date().toISOString(), filed_to_id: row.id, last_error: null })(),
      deleteHeldCopy: async (id) => {
        try {
          await platform.deleteFile(id);
        } catch (err) {
          if (!isGone(err)) throw err;
        }
      },
      markCopyDeleted: () => mark({ held_copy_deleted_at: new Date().toISOString() })(),
      recordError: (_r, message) => mark({ last_error: message.slice(0, 1000) })(),
    });
    total[outcome] += 1;
  }
  return total;
}
