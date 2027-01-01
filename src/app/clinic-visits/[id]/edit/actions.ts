"use server";

import { syncNoteTagsOrMessage } from "@/lib/note-tags/sync";
import { revalidatePath } from "next/cache";
import { popupReturn } from "@/lib/popup-return";
import { redirect } from "next/navigation";
import { runWriteAction } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getSiteOrigin } from "@/lib/site-origin";
import { checkEditVisit, trimOrNull } from "@/lib/clinics/visit-form";
import { syncVisitToCalendar } from "@/lib/clinics/calendar-sync";
import { dbErrorText } from "@/lib/db-error-text";

// PI FAILOVER (D): the one write here goes through runWriteAction(); the redirect is taken AFTER it returns, so a
// replay of a saved request redirects too instead of leaving an open claim (the wrapper rethrows a redirect).
export type ClinicVisitEditState = { ok: false; error: string } | undefined;

function str(formData: FormData, key: string): string | null {
  return trimOrNull(formData.get(key));
}

/**
 * Updates one visit: clinic, doctor, date/time, status, reason, notes and — after
 * the visit, from the invoice — the cost (0053). Rows for a deceased
 * resident are locked (0026), which the page refuses to show a form for.
 * RLS filters rather than rejects, so a volunteer's update matches no
 * row and reads as "not authorised".
 */
export async function updateClinicVisit(
  _state: ClinicVisitEditState,
  formData: FormData,
): Promise<ClinicVisitEditState> {
  const { t } = await getT();
  const e = t.vetVisits.errors;
  const supabase = await createClient();
  const result = await runWriteAction<{ redirectTo: string }>(
    "clinicVisits.update",
    {
      somethingWentWrong: t.common.somethingWentWrong,
      saveUnknown: t.common.saveUnknown,
      reloadToSave: t.common.reloadToSave,
    },
    { id: writeRequestIdFrom(formData), action: "clinicVisits.update", db: supabase },
    async () => {
      if (!can(await loadPermissions(), "medical.visits")) return { ok: false, error: e.notAuthorized };

      const rawVisitId = str(formData, "visitId");
      const rawResidentId = str(formData, "residentId");
      const costNotesOnly = str(formData, "costNotesOnly") === "1";
      const onSite = str(formData, "onSite") === "1";
      const checked = checkEditVisit({
        visitId: rawVisitId,
        residentId: rawResidentId,
        costNotesOnly,
        clinicId: str(formData, "clinicId"),
        onSite,
        appointmentDateLocal: str(formData, "appointmentDate"),
        status: str(formData, "status"),
      });
      if (!checked.ok) return { ok: false, error: e[checked.key] };
      const { clinicId, status, visitId, residentId } = checked;
      const appointmentDate = checked.appointmentDate ?? new Date(NaN);

      const doctorName = str(formData, "doctorName");

      const { data, error } = await supabase
        .from("clinic_visits")
        .update(
          costNotesOnly
            ? // A deceased resident's visit (0310): the database refuses any other column, so send no other.
              { notes: str(formData, "notes") }
            : {
                clinic_id: clinicId,
                on_site: onSite,
                appointment_date: appointmentDate.toISOString(),
                status,
                reason: str(formData, "reason"),
                // str() trims and turns blank into null, as 0074's comment promises.
                doctor_name: doctorName,
                notes: str(formData, "notes"),
              },
        )
        .eq("id", visitId)
        .eq("resident_id", residentId)
        .select("id")
        .returns<{ id: string }[]>();
      // 0107: a visit with prescriptions linked cannot move past today.
      if (error?.code === "23514" && error.message.includes("prescriptions_visit_not_in_future")) {
        return { ok: false, error: e.prescriptionsBlockFuture };
      }
      if (error) return { ok: false, error: await dbErrorText("clinic-visits.id.edit", error) };
      if (!data || data.length === 0) return { ok: false, error: e.notAuthorized };

      {
        const tagFailure = await syncNoteTagsOrMessage(
          supabase,
          { table: "clinic_visits", column: "notes", rowId: visitId, residentId },
          formData,
          "notes",
          str(formData, "notes"),
          t.residents.tags,
        );
        if (tagFailure) return { ok: false, error: tagFailure };
      }

      // Saved first; the calendar is second and can never undo it (calendar-sync.ts). A failure is left on the visit.
      if (!costNotesOnly) await syncVisitToCalendar(visitId, (await getSiteOrigin())?.origin ?? null);

      revalidatePath(`/residents/${residentId}`);
      revalidatePath(`/residents/${residentId}/clinic-visits`);
      if (clinicId) revalidatePath(`/clinics/${clinicId}`, "page");
      revalidatePath(`/clinic-visits/${visitId}`);
      revalidatePath("/clinics");
      return { ok: true, redirectTo: `/residents/${residentId}/clinic-visits` };
    },
  );
  if (result.ok) redirect(popupReturn(formData, result.redirectTo));
  return result;
}
