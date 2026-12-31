import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { ensureResidentMedicalFolder, ensureResidentPhotosFolder, ensureUploadsFolder, getDriveClient } from "@/lib/google/drive";
import { driveImageUrl } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { visitDate } from "@/lib/clinics/linkable";
import { fileOlderType } from "@/lib/uploads/attach-older";

const OLDER_TYPES = ["general_bill", "utility_bill", "maintenance_bill", "stock_receipt", "resident_photo", "shelter_photo"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Resident = { id: string; name: string; resident_code: string; drive_folder_id: string | null };

/**
 * Files a STAGED upload (stored once by /api/uploads/stage, registered with the person's chosen_type) onto its record BY REFERENCE:
 * the file is moved into the folder that activity already uses (the id does not change) and handed to the activity's own
 * record_attachment() with the same id. No new write path: the same RPC, the same activity checks and the same deceased lock as
 * /api/blood-tests/[id]/attachments and /api/clinic-visits/[id]/report, which are unchanged and stay live. Afterwards the
 * document_uploads row is linked to the attachment (record_kind/record_id/recorded_at, both or neither).
 */
async function handlePost(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;
  const { id: uploadId } = await params;
  const { t } = await getT();
  const body = (await request.json().catch(() => ({}))) as { ownerId?: unknown; category?: unknown; dateTaken?: unknown; billDate?: unknown; datePrecision?: unknown; paidByTaker?: unknown; amount?: unknown; supplierId?: unknown; words?: unknown; fromWords?: unknown };
  const ownerId = typeof body.ownerId === "string" ? body.ownerId : "";
  if (!UUID.test(uploadId)) return NextResponse.json({ error: t.uploadCentre.errors.generic }, { status: 400 });

  const supabase = await createClient();
  const { data: ups } = await supabase
    .from("document_uploads")
    .select("id, chosen_type, drive_file_id, file_name, mime_type, uploaded_at, record_id, discarded_at")
    .eq("id", uploadId)
    .limit(1)
    .returns<{ id: string; chosen_type: string; drive_file_id: string; file_name: string; mime_type: string; uploaded_at: string; record_id: string | null; discarded_at: string | null }[]>();
  const up = ups?.[0];
  if (!up || up.record_id || up.discarded_at) return NextResponse.json({ error: t.uploadCentre.errors.generic }, { status: 404 });

  if ((OLDER_TYPES as readonly string[]).includes(up.chosen_type)) {
    // Bills and photos: filed by reference into the activity's own record_attachment(); see attach-older.ts.
    const filed = await fileOlderType(supabase, up, { ownerId, category: body.category, dateTaken: body.dateTaken, billDate: body.billDate, datePrecision: body.datePrecision, paidByTaker: body.paidByTaker === true, amount: body.amount, supplierId: body.supplierId, words: body.words, fromWords: body.fromWords });
    if (filed.link) {
      await supabase
        .from("document_uploads")
        .update({ record_kind: filed.link.kind, record_id: filed.link.id, recorded_at: new Date().toISOString() })
        .eq("id", uploadId);
    }
    return filed.response;
  }
  if (!UUID.test(ownerId)) return NextResponse.json({ error: t.uploadCentre.errors.generic }, { status: 400 });

  const perms = await loadPermissions();
  const isBlood = up.chosen_type === "blood_work";
  const isVisit = up.chosen_type === "clinic_visit_report";
  // The activity each type's own route asks: blood work medical.blood_tests, a clinic report medical.visits at edit.
  if (!((isBlood && can(perms, "medical.blood_tests")) || (isVisit && can(perms, "medical.visits", "edit")))) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }

  let resident: Resident | null = null;
  let date = "";
  if (isBlood) {
    const { data } = await supabase
      .from("blood_tests")
      .select("id, date, residents(id, name, resident_code, drive_folder_id)")
      .eq("id", ownerId)
      .limit(1)
      .returns<{ id: string; date: string; residents: Resident | null }[]>();
    resident = data?.[0]?.residents ?? null;
    date = data?.[0]?.date ?? "";
    if (!resident) return NextResponse.json({ error: t.uploads.errors.bloodTestNotFound }, { status: 404 });
  } else {
    const { data } = await supabase
      .from("clinic_visits")
      .select("id, appointment_date, residents(id, name, resident_code, drive_folder_id)")
      .eq("id", ownerId)
      .limit(1)
      .returns<{ id: string; appointment_date: string; residents: Resident | null }[]>();
    resident = data?.[0]?.residents ?? null;
    if (!resident || !data?.[0]) return NextResponse.json({ error: t.uploads.errors.visitNotFound }, { status: 404 });
    date = visitDate(data[0]);
  }

  // A late blood test report goes on a closed record (0577, #nodoc t40); the rest of the closed record stays locked.
  if (!isBlood) {
    const { data: state } = await supabase
      .from("resident_current_state")
      .select("is_deceased")
      .eq("resident_id", resident.id)
      .limit(1)
      .returns<{ is_deceased: boolean }[]>();
    if (state?.[0]?.is_deceased) return NextResponse.json({ error: t.uploads.errors.residentDied }, { status: 409 });
  }

  const drive = getDriveClient();
  const target = isBlood
    ? await ensureResidentMedicalFolder(drive, resident, date)
    : await ensureResidentPhotosFolder(drive, resident, "Medical", date);
  if (target.isNewResidentFolder) {
    await supabase.from("residents").update({ drive_folder_id: target.residentFolderId }).eq("id", resident.id);
  }
  const stagingId = await ensureUploadsFolder(drive, up.uploaded_at.slice(0, 7));
  // Filed now, so named now: the staged copy kept the name it arrived with.
  const fileName = uploadFileName({ type: isBlood ? "Blood test" : "Doctor report", originalName: up.file_name, date });
  await drive.moveFile({ fileId: up.drive_file_id, addParents: target.uploadFolderId, removeParents: stagingId, name: fileName });

  const { data: rec, error } = await supabase.rpc("record_attachment", {
    p_owner_type: isBlood ? "blood_test" : "clinic_visit",
    p_owner_id: ownerId,
    p_drive_file_id: up.drive_file_id,
    p_file_name: fileName,
    ...(isVisit ? { p_sub_folder: "Medical", p_purpose: "report" } : {}),
    p_date_taken: date,
  });
  const row = (rec as { attachment: { id: string } }[] | null)?.[0];
  if (error || !row) {
    try {
      // Put it back where it was staged, so a refused record leaves the file findable and the row unlinked.
      await drive.moveFile({ fileId: up.drive_file_id, addParents: stagingId, removeParents: target.uploadFolderId });
    } catch {
      // Best effort.
    }
    const words = error ? dbRefusal(isBlood ? "bloodTests.attachments.record" : "clinicVisits.report.record", error, t).error : t.uploads.errors.couldNotRecordFile;
    return NextResponse.json({ error: words }, { status: 500 });
  }
  // chosen_type is never touched: only the record link is set.
  await supabase
    .from("document_uploads")
    .update({ record_kind: "attachments", record_id: row.attachment.id, recorded_at: new Date().toISOString() })
    .eq("id", uploadId);
  return NextResponse.json({ attachmentId: row.attachment.id, fileUrl: driveImageUrl(up.drive_file_id) });
}

export const POST = withDriveErrors(handlePost);
