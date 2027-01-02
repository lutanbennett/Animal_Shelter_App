"use server";

import { dbRefusal } from "@/lib/db-refusal";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { syncNoteTagsOrMessage } from "@/lib/note-tags/sync";
import { isFutureDate, isIsoDate } from "@/lib/placements/dates";

export type ProcedureEditState = ActionResult | undefined;

function str(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Corrects a logged procedure (#pgfx4 t5), the way updatePrescription corrects a prescription: its type, date, linked
 * visit and notes. Asks medical.procedures, the activity procedures_update_perm asks (0264) and the Edit button is drawn
 * on. Files are managed on the Procedures tab row, not here. An archived procedure is not edited (restore it first).
 */
export async function updateProcedure(_state: ProcedureEditState, formData: FormData): Promise<ProcedureEditState> {
  const { t } = await getT();
  const supabase = await createClient();
  const outcome = await runWriteAction<{ redirectTo: string }>(
    "procedures.update",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: writeRequestIdFrom(formData), action: "procedures.update", db: supabase },
    async () => {
      if (!can(await loadPermissions(), "medical.procedures")) return { ok: false, error: t.common.notAllowed };
      const residentId = str(formData, "residentId");
      if (!residentId) return { ok: false, error: t.procedures.errors.missingResident };
      const procedureId = str(formData, "procedureId");
      if (!procedureId) return { ok: false, error: t.procedures.errors.saveFailed };
      const date = str(formData, "date");
      if (!date) return { ok: false, error: t.procedures.errors.enterDate };
      if (!isIsoDate(date) || Number.isNaN(new Date(date).getTime())) return { ok: false, error: t.procedures.errors.invalidDate };
      if (isFutureDate(date, new Date())) return { ok: false, error: t.procedures.errors.dateInFuture };
      const procedureTypeId = str(formData, "procedureTypeId");
      if (!procedureTypeId) return { ok: false, error: t.procedures.errors.selectType };
      const notes = str(formData, "notes");

      const { data, error } = await supabase
        .from("procedures")
        .update({ procedure_type_id: procedureTypeId, clinic_visit_id: str(formData, "clinicVisitId"), date, notes })
        .eq("id", procedureId)
        .eq("resident_id", residentId)
        .is("archived_at", null)
        .select("id")
        .returns<{ id: string }[]>();
      if (error) return dbRefusal("procedures.update", error, t);
      // RLS filters rather than rejects: a refused update matches no rows.
      if (!data || data.length === 0) return { ok: false, error: t.procedures.errors.saveFailed };

      const tagFailure = await syncNoteTagsOrMessage(
        supabase,
        { table: "procedures", column: "notes", rowId: procedureId, residentId },
        formData,
        "notes",
        notes,
        t.residents.tags,
      );
      if (tagFailure) return { ok: false, error: tagFailure };

      revalidatePath(`/residents/${residentId}`);
      revalidatePath(`/residents/${residentId}/procedures`);
      return { ok: true, redirectTo: `/residents/${residentId}/procedures` };
    },
  );
  if (outcome.ok) redirect(outcome.redirectTo);
  return outcome;
}
