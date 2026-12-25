"use server";

// write-requests: row-keyed -- the visitor writes as anon, so claim_write_request() has no auth.uid() to claim as.
// The browser's request id is the report row's own id (the desexing sign-up's pattern, 0297): a replay hits the primary key
// (23505) and is answered as done, so it takes no second row.

import { createPublicFormClient } from "@/lib/supabase/public-client";
import { databaseFailure, runAction, type ActionRefusal, type ActionResult } from "@/lib/action-result";
import { getT } from "@/lib/i18n/get-t";
import { makeThrottle } from "@/lib/platform/enquiry";
import { callerKey } from "@/lib/platform/caller-key";
import { cleanPhoto } from "@/lib/animal-reports/photo";
import { storeReportPhoto } from "@/lib/animal-reports/photo-store";
import { checkReport, type ReportFields } from "@/lib/animal-reports/form";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// 5 reports per client per 10 minutes, in memory like the enquiry form.
const allow = makeThrottle(5, 10 * 60 * 1000);
const refuse = (error: string): ActionRefusal => ({ ok: false, error });

/**
 * The public report (0372). Written as the anon role on purpose, never as whoever's session the request carries, so a
 * signed-in staff member trying the form gets exactly what a visitor gets. The insert asks for nothing back, because
 * anon has no SELECT on reports and the page must never echo a person's details. This page cannot be hidden
 * (docs/decisions/2026-11-13-report-an-animal.md), so there is no hidden-page check here.
 */
export async function reportAnAnimal(fields: ReportFields, requestId: string, photoForm?: FormData): Promise<ActionResult<{ photoNotice?: string }>> {
  const { t } = await getT();
  return runAction("animalReport.submit", t.common.somethingWentWrong, async () => {
    // Honeypot: a person never sees this field; a bot is thanked and nothing is stored. Both checks run before anything,
    // the photo included, is stored (CR-06).
    if (String(photoForm?.get("website") ?? "") !== "") return { ok: true };
    if (!allow(await callerKey())) return refuse(t.common.somethingWentWrong("animalReport.submit"));
    if (!UUID.test(requestId)) return refuse(t.common.somethingWentWrong("animalReport.submit"));
    const checked = checkReport(fields);
    if (!checked.ok) return refuse(t.animalReport.errors[checked.problem]);

    // No shelter, no report: refused before anything is stored, so a refusal leaves no orphan photo. Never a default shelter.
    const anon = await createPublicFormClient();
    if (!anon) return refuse(t.common.somethingWentWrong("animalReport.submit"));

    // The optional photo: checked, cleaned of metadata and stored BEFORE the row, so a row never points at nothing.
    // One file per report, named by the report's own id.
    // #nodoc t39: a photo that cannot be cleaned or stored NEVER costs the report (Lutan, 2026-12-19). The report is saved without it and
    // the person is told the photo did not attach. A photo that could not be cleaned of its metadata is dropped, never stored raw.
    let photo_path: string | null = null;
    let photoNotice: string | undefined;
    const file = photoForm?.get("photo");
    if (file instanceof File && file.size > 0) {
      const cleaned = await cleanPhoto(new Uint8Array(await file.arrayBuffer()));
      if (!cleaned.ok) photoNotice = t.animalReport.errors[cleaned.problem];
      else if (!(await storeReportPhoto(requestId, cleaned.jpeg))) photoNotice = t.animalReport.errors.photoFailed;
      else photo_path = `${requestId}.jpg`;
    }

    const { error } = await anon.from("animal_reports").insert({ id: requestId, ...checked.report, photo_path });
    // 23505: the same request id arrived twice at once and the first wrote the row. That is done, not an error.
    if (error && error.code !== "23505") return databaseFailure("animalReport.submit", error, t.common);
    return photoNotice ? { ok: true, photoNotice } : { ok: true };
  });
}
