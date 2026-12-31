"use server";

import { revalidatePath } from "next/cache";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { createClient } from "@/lib/supabase/server";
import { getDriveClient } from "@/lib/google/drive";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";

export type ProcedureActionState = ActionResult;

export async function deleteProcedureAttachment(
  residentId: string,
  attachmentId: string,
  requestId: string,
): Promise<ProcedureActionState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction(
    "residents.deleteProcedureAttachment",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "residents.deleteProcedureAttachment", db: supabase },
    async () => {
    if (!can(await loadPermissions(), "medical.procedures")) return { ok: false, error: t.common.notAllowed };
    const { data: attachment, error: selectError } = await supabase
      .from("attachments")
      .select("id, drive_file_id")
      .eq("id", attachmentId)
      .eq("owner_type", "procedure")
      .limit(1)
      .returns<{ id: string; drive_file_id: string }[]>();

    const attachmentRow = attachment?.[0];
    if (selectError || !attachmentRow) {
      return { ok: false, error: (await dbErrorTextOrNull("residents.id.procedures", selectError)) ?? (await getT()).t.uploads.errors.attachmentNotFound };
    }

    // Under RLS a refused delete matches no row and raises no error, so the
    // row count is the only proof it went; without it the Drive file below
    // would be trashed while the record survives.
    const { data: deletedRows, error: deleteError } = await supabase
      .from("attachments")
      .delete()
      .eq("id", attachmentId)
      .select("id");

    if (deleteError) {
      return { ok: false, error: await dbErrorText("residents.id.procedures", deleteError) };
    }
    if (deletedRows?.length !== 1) {
      return { ok: false, error: t.common.notAllowedToDeleteFile };
    }

    try {
      await getDriveClient().trashFile(attachmentRow.drive_file_id);
    } catch {
      // The DB record is already gone; an orphaned Drive file is a minor
      // cleanup issue, not worth failing the user-facing action over (same
      // tradeoff as deleteBloodTestAttachment).
    }

    revalidatePath(`/residents/${residentId}`);
    revalidatePath(`/residents/${residentId}/procedures`);
    return { ok: true };
    },
  );
}
