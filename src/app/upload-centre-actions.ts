"use server";

import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { can } from "@/lib/permissions/can";
import { isDocumentType, offeredTypes, STAGED_TYPES } from "@/lib/uploads/document-types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type UploadRecordInput = {
  chosenType: string;
  driveFileId: string;
  fileName: string;
  mimeType: string;
  residentId: string | null;
  /** What the type's own route made: bills_inbox (a card) or attachments (a photo). */
  recordKind: "bills_inbox" | "attachments";
  recordId: string;
};

/**
 * Writes the document_uploads row AFTER the type's own route has saved the file and its record (that route is the activity's
 * own write path; nothing here makes a bill or a photo). chosen_type is what the PERSON picked; the suggested_* columns are
 * the model's seam and stay null in phase 1. The table has no card of its own: its policy asks the type's activity.
 */
export async function recordDocumentUpload(
  input: UploadRecordInput,
  requestId: string | null,
): Promise<ActionResult<{ uploadId: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<{ uploadId: string }>(
    "uploads.recordDocumentUpload",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "uploads.recordDocumentUpload", db: supabase },
    async () => {
      const user = await getCurrentUser();
      const perms = await loadPermissions();
      if (!user || !isDocumentType(input.chosenType) || !offeredTypes(perms, input.residentId != null).includes(input.chosenType)) {
        return { ok: false, error: t.uploadCentre.errors.notAllowed };
      }
      if (!UUID.test(input.recordId) || (input.residentId != null && !UUID.test(input.residentId))) {
        return { ok: false, error: t.uploadCentre.errors.generic };
      }
      const { data, error } = await supabase
        .from("document_uploads")
        .insert({
          uploaded_by: user.id,
          drive_file_id: input.driveFileId,
          file_name: input.fileName,
          mime_type: input.mimeType,
          chosen_type: input.chosenType,
          resident_id: input.residentId,
          record_kind: input.recordKind,
          record_id: input.recordId,
          recorded_at: new Date().toISOString(),
        })
        .select("id")
        .limit(1)
        .returns<{ id: string }[]>();
      const row = data?.[0];
      if (error || !row) return { ok: false, error: t.uploadCentre.errors.generic };
      return { ok: true, uploadId: row.id };
    },
  );
}

/** A wrong upload is discarded, never deleted: the row stays, so the mistake survives (the table has no delete policy). */
export async function discardDocumentUpload(uploadId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction(
    "uploads.discardDocumentUpload",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "uploads.discardDocumentUpload", db: supabase },
    async () => {
      if (!UUID.test(uploadId)) return { ok: false, error: t.uploadCentre.errors.generic };
      const { data, error } = await supabase
        .from("document_uploads")
        .update({ discarded_at: new Date().toISOString() })
        .eq("id", uploadId)
        .select("id")
        .limit(1)
        .returns<{ id: string }[]>();
      if (error || !data?.[0]) return { ok: false, error: t.uploadCentre.errors.generic };
      return { ok: true };
    },
  );
}

/**
 * THE SEAM (phase 2, not built; production has no model). A model slots in between "the file is stored" and "the person picks":
 * it takes the upload id, reads the stored file by drive_file_id, and writes suggested_type, suggestion_confidence and
 * suggested_by on the same document_uploads row; the sheet then pre-selects the suggestion when confident and asks otherwise.
 * What the person finally picks still lands in chosen_type. Phase 1 uploads through the type's own route after the pick, so
 * the stored-file-before-the-pick half is still to build: see this PR's body.
 */
export async function suggestDocumentType(_driveFileId: string): Promise<{ type: string; confidence: number; by: string } | null> {
  return null;
}
