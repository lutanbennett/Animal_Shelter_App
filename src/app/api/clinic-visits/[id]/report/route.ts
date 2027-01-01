import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { ensureResidentPhotosFolder, getDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { driveImageUrl } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { readBillFile } from "@/lib/bills/upload";
import { visitDate } from "@/lib/clinics/linkable";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Adds one page of the doctor's written report to a clinic visit (0220: an attachment with purpose
 * 'report'), or a prescription or procedure document (`?kind=`, 0681). Filed in the resident's own Drive folder under Photos/Medical, which no public view reads.
 * The database decides whether the row may exist (record_attachment, then the attachments policies);
 * a refused row removes the Drive file again.
 */
async function handlePost(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const { t } = await getT();
  if (!can(await loadPermissions(), "medical.visits", "edit")) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  const asked = new URL(request.url).searchParams.get("kind") ?? "report";
  if (asked !== "report" && asked !== "prescription" && asked !== "procedure") return NextResponse.json({ error: "Not found." }, { status: 404 });
  // The same cards record_attachment() asks (0681).
  if ((asked === "prescription" && !can(await loadPermissions(), "medical.prescriptions", "edit")) || (asked === "procedure" && !can(await loadPermissions(), "medical.procedures", "edit"))) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  const read = await readBillFile(request);
  if ("response" in read) return read.response;
  const { file, mimeType } = read;

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("clinic_visits")
    .select("id, appointment_date, residents(id, name, resident_code, drive_folder_id)")
    .eq("id", id)
    .limit(1)
    .returns<
      {
        id: string;
        appointment_date: string;
        residents: { id: string; name: string; resident_code: string; drive_folder_id: string | null } | null;
      }[]
    >();
  const visit = rows?.[0];
  if (!visit || !visit.residents) return NextResponse.json({ error: (await getT()).t.uploads.errors.visitNotFound }, { status: 404 });
  const resident = visit.residents;

  // The deceased lock would refuse the row only after the upload; stop before Drive is touched.
  const { data: state } = await supabase
    .from("resident_current_state")
    .select("is_deceased")
    .eq("resident_id", resident.id)
    .limit(1)
    .returns<{ is_deceased: boolean }[]>();
  if (state?.[0]?.is_deceased) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.residentDied }, { status: 409 });
  }

  const url = new URL(request.url);
  const askedDate = url.searchParams.get("date");
  const reportDate = askedDate && ISO_DATE.test(askedDate) ? askedDate : visitDate(visit);
  const note = (url.searchParams.get("note") ?? "").trim().slice(0, 500);

  const fileName = uploadFileName({ type: asked === "report" ? "Doctor report" : asked === "prescription" ? "Prescription" : "Procedure", originalName: file.name, date: reportDate });

  const drive = getDriveClient();
  let folders: Awaited<ReturnType<typeof ensureResidentPhotosFolder>>;
  try {
    folders = await ensureResidentPhotosFolder(drive, resident, "Medical", reportDate);
  } catch (err) {
    // The shelter's Drive is DISCONNECTED (not never connected): keep the page and let the drain complete the report (#emhld t7).
    // A held page can only be completed as a doctor's report, so the other kinds say so and ask for another go.
    if (!holdableUpload(err) || asked !== "report") throw err;
    const held = await holdRecordUpload(file, mimeType, { type: "clinic_visit", id, date: reportDate, note: note || null });
    if (held === "held" || held === "already") return NextResponse.json({ held: true }, { status: 202 });
    return NextResponse.json({ error: t.refusals[held === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
  }
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = folders;
  if (isNewResidentFolder) {
    await supabase.from("residents").update({ drive_folder_id: residentFolderId }).eq("id", resident.id);
  }
  const driveFileId = await uploadImageToFolder(drive, uploadFolderId, { name: fileName, mimeType, content: file });

  const { data, error } = await supabase.rpc("record_attachment", {
    p_owner_type: "clinic_visit",
    p_owner_id: id,
    p_drive_file_id: driveFileId,
    p_file_name: fileName,
    p_sub_folder: "Medical",
    p_date_taken: reportDate,
    p_purpose: asked,
  });
  const row = (data as { attachment: { id: string } }[] | null)?.[0];
  if (error || !row) {
    try {
      await drive.deleteFile(driveFileId);
    } catch {
      // Best effort.
    }
    // record_attachment raises keys since 0365; dbRefusal() words them in the reader's language. A missing row carries no error, so it keeps the generic words.
    const words = error ? dbRefusal("clinicVisits.report.record", error, t).error : t.uploads.errors.couldNotRecordFile;
    return NextResponse.json({ error: words }, { status: 500 });
  }
  await markUploadConnected();
  if (note) await supabase.from("attachments").update({ caption: note }).eq("id", row.attachment.id);

  return NextResponse.json({
    attachmentId: row.attachment.id,
    driveFileId,
    fileName,
    mimeType,
    fileUrl: driveImageUrl(driveFileId),
  });
}

export const POST = withDriveErrors(handlePost);
