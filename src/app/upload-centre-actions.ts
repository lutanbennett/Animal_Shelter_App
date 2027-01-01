"use server";

import { createClient } from "@/lib/supabase/server";
import { driveRootFolderId } from "@/lib/shelter-settings";
import { findOrCreateFolderPath, getDriveClient } from "@/lib/google/drive";
import { UPLOADS_PATH } from "@/lib/google/drive-folders";
import { fileIsInFolder } from "@/lib/google/file-in-folder";
import { getT } from "@/lib/i18n/get-t";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { can } from "@/lib/permissions/can";
import { allRows } from "@/lib/bills/export";
import { readUploadWords } from "@/lib/search/upload-words";
import { todayIso } from "@/lib/format";
import { visitLabel } from "@/lib/uploads/add-file-words";
import { visitDate } from "@/lib/clinics/linkable";
import type { ResidentOption } from "@/components/ResidentPicker";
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
 * Step 2 for a STAGED file: the file is already stored once in Drive (/api/uploads/stage); this writes the document_uploads row with
 * chosen_type, what the PERSON said, before any form opens. The record link stays null until the activity's own filing sets it
 * (/api/uploads/[id]/attach). chosen_type is written here and never updated anywhere. suggested_* stay null in phase 1.
 */
export async function registerStagedUpload(
  input: { chosenType: string; driveFileId: string; fileName: string; mimeType: string; residentId: string | null },
  requestId: string | null,
): Promise<ActionResult<{ uploadId: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<{ uploadId: string }>(
    "uploads.registerStagedUpload",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "uploads.registerStagedUpload", db: supabase },
    async () => {
      const user = await getCurrentUser();
      const perms = await loadPermissions();
      if (!user || !isDocumentType(input.chosenType) || !STAGED_TYPES.includes(input.chosenType) || !offeredTypes(perms, input.residentId != null).includes(input.chosenType)) {
        return { ok: false, error: t.uploadCentre.errors.notAllowed };
      }
      if (input.residentId != null && !UUID.test(input.residentId)) return { ok: false, error: t.uploadCentre.errors.generic };
      // CR-03: the id comes from the browser. Accept it only if it is a file inside Uploads/<yyyy-mm>, where /api/uploads/stage puts it.
      const rootId = await driveRootFolderId();
      if (!rootId) return { ok: false, error: t.uploadCentre.errors.generic };
      const drive = getDriveClient();
      const uploadsId = await findOrCreateFolderPath(drive, rootId, UPLOADS_PATH);
      if (!(await fileIsInFolder(drive, input.driveFileId, uploadsId, { depth: 1 }))) return { ok: false, error: t.uploadCentre.errors.generic };
      const { data, error } = await supabase
        .from("document_uploads")
        .insert({
          uploaded_by: user.id,
          drive_file_id: input.driveFileId,
          file_name: input.fileName,
          mime_type: input.mimeType,
          chosen_type: input.chosenType,
          resident_id: input.residentId,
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

export type WordsRead = {
  date?: string;
  amount?: string;
  /** Who the words could mean: one is filled in, more is a question. */
  animals: ResidentOption[];
  supplierIds: string[];
  /** Every supplier and clinic, for the "From" list. */
  suppliers: { id: string; name: string }[];
  /** suppliers.directory at edit: whether the supplier picker draws stars (#spfav). */
  canStarSupplier: boolean;
};

/**
 * #updct t5: fills the Add a file form from the words typed with the files, without AI (lib/search/upload-words.ts). Reads only,
 * under the asker's own RLS; nothing is saved until Save.
 */
export async function readFileWords(words: string): Promise<WordsRead | null> {
  if (!words.trim() || words.length > 1000 || offeredTypes(await loadPermissions(), true).length === 0) return null;
  const supabase = await createClient();
  type Animal = { id: string; name: string; thai_name: string | null; resident_code: string | null; current_status: string | null };
  const [animals, suppliers] = await Promise.all([
    allRows<Animal>((from, to) => supabase.from("resident_who_and_where").select("id, name, thai_name, resident_code, current_status").order("id").range(from, to)),
    allRows<{ id: string; name: string }>((from, to) => supabase.from("suppliers").select("id, name").order("name").order("id").range(from, to)),
  ]);
  const read = readUploadWords(words, {
    today: todayIso(),
    animals: animals.map((a) => ({ id: a.id, names: [a.name, a.thai_name] })),
    suppliers: suppliers.map((s) => ({ id: s.id, names: [s.name] })),
  });
  return {
    date: read.date,
    amount: read.amount,
    animals: animals.filter((a) => read.animals.includes(a.id)).map((a) => ({ id: a.id, name: a.name, thai_name: a.thai_name, current_status: a.current_status, code: a.resident_code })),
    supplierIds: read.suppliers,
    suppliers,
    canStarSupplier: can(await loadPermissions(), "suppliers.directory", "edit"),
  };
}

export type VisitChoice = { id: string; label: string; date: string; clinicId: string | null };

/** The resident's open clinic visits, for filing a report on one. Read through RLS; asks the same activity the report route asks. */
export async function listVisitsForReport(residentId: string): Promise<VisitChoice[]> {
  if (!UUID.test(residentId) || !can(await loadPermissions(), "medical.visits", "edit")) return [];
  const { locale } = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from("clinic_visits")
    .select("id, appointment_date, reason, clinic_id")
    .eq("resident_id", residentId)
    .is("archived_at", null)
    .order("appointment_date", { ascending: false })
    .limit(30)
    .returns<{ id: string; appointment_date: string; reason: string | null; clinic_id: string | null }[]>();
  return (data ?? []).map((v) => ({ id: v.id, date: visitDate(v), clinicId: v.clinic_id, label: visitLabel(v, locale) }));
}

/**
 * THE SEAM for a model (not built; production has no model). RELAXED 2026-12-18 (docs/decisions/2026-12-18-drive-ai-rules-relaxed.md): a model may
 * read the shelter's own stored file, so the seam may take the staged upload's id and the file may already be in Drive. What still binds is
 * Addendum item 1: the read must go through a Google MCP, not our own Drive REST code (check-drive-ai-boundary). Today it returns null, so the sheet always asks.
 */
export async function suggestDocumentType(_arrivalId: string): Promise<{ type: string; confidence: number; by: string } | null> {
  return null;
}
