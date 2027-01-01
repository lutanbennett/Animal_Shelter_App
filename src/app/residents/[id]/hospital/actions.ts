"use server";

import { syncNoteTagsOrMessage } from "@/lib/note-tags/sync";
import { revalidatePath } from "next/cache";
import { popupReturn } from "@/lib/popup-return";
import { redirect } from "next/navigation";
import { runWriteAction, type ActionRefusal, type WriteMessages } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { sendResidentToHospital } from "@/lib/placements/hospital";

export type SendToHospitalState = ActionRefusal | undefined;

/** The words runWriteAction() needs. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

function str(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Records a SendToHospital placement from the hub's send-to-hospital page.
 * The rules (roles, date, current status) live in the shared helper. Bound
 * to the resident id.
 */
export async function sendToHospital(
  residentId: string,
  _state: SendToHospitalState,
  formData: FormData,
): Promise<SendToHospitalState> {
  const { t } = await getT();
  const supabase = await createClient();
  // PI FAILOVER (D): the success path REDIRECTS, and a redirect throws, which would leave the claim open and
  // make a replay read "we cannot tell". So the body returns where to go, the result is stored, and the
  // redirect happens after runWriteAction() has finished the claim.
  const done = await runWriteAction<{ redirectTo: string }>(
    "residents.sendToHospital",
    write(t),
    { id: writeRequestIdFrom(formData), action: "residents.sendToHospital", db: supabase },
    async () => {

      const result = await sendResidentToHospital(supabase, t, {
        residentId,
        date: str(formData, "date") ?? "",
        notes: str(formData, "notes"),
      });
      if ("error" in result) return { ok: false, error: result.error };
      {
        const tagFailure = await syncNoteTagsOrMessage(
          supabase,
          { table: "placement_history", column: "notes", rowId: result.id, residentId },
          formData,
          "notes",
          str(formData, "notes"),
          t.residents.tags,
        );
        if (tagFailure) return { ok: false, error: tagFailure };
      }

      revalidatePath("/residents");
      revalidatePath(`/residents/${residentId}`);
      revalidatePath(`/residents/${residentId}/housing`);
      revalidatePath(`/residents/${residentId}/clinic-visits`);
      // Occupancy on the enclosure browser and both enclosure hubs changes too.
      revalidatePath("/enclosures", "layout");
      return { ok: true, redirectTo: `/residents/${residentId}` };
    },
  );
  if (done.ok) redirect(popupReturn(formData, done.redirectTo));
  return done;
}
