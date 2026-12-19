import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import {
  ensureResidentMedicalFolder,
  getDriveClient,
  uploadImageToFolder,
} from "@/lib/google/drive";
import { driveImageUrl, medicalSubFolder } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

/**
 * Attaches one file (an X-ray, an ultrasound still, a discharge sheet) to
 * a procedure. Same shape as the blood-test attachment route: role gate,
 * type/size checks, deceased check before Drive is touched, upload into
 * Residents/<Name> (<ID>)/Medical/<yyyy>/<MMDD>/, then
 * record_attachment() with owner_type 'procedure'.
 */
async function handlePost(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id: procedureId } = await params;

  // The activity 0152 asks of this owner_type, in the attachments policies and record_attachment().
  // Asked here, before Drive is touched, so a refused upload cannot orphan a file. The clinic scope is
  // left to the database (sees_all_clinical(); the doctor has no cell rows yet, so is refused here as before).
  const perms = await loadPermissions();
  if (!can(perms, "medical.procedures")) {
    const { t } = await getT();
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.noFile }, { status: 400 });
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported file type: ${file.type || "unknown"}.` },
      { status: 400 },
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: (await getT()).t.uploads.errors.tooLarge },
      { status: 400 },
    );
  }

  // The browser's type is a guess from the name; the bytes decide (file-signature.ts).
  const mimeType = await checkFileSignature(file, ALLOWED_MIME_TYPES);
  if (!mimeType) {
    const { t } = await getT();
    return NextResponse.json(
      { error: t.uploads.notReadable(file.name, formatNames(ALLOWED_MIME_TYPES)) },
      { status: 400 },
    );
  }

  const supabase = await createClient();

  // Every role can read procedures (0001), so the lookup itself isn't the
  // gate: the medical.procedures check above and record_attachment()'s own role
  // check are, and both let staff/volunteers attach files to a record a
  // doctor created (decisions.md: volunteers may write "attachments/photos,
  // any owner type").
  const { data: procedure, error: procedureError } = await supabase
    .from("procedures")
    .select(
      "id, date, procedure_types(name), residents(id, name, resident_code, drive_folder_id)",
    )
    .eq("id", procedureId)
    .limit(1)
    .returns<
      {
        id: string;
        date: string;
        procedure_types: { name: string } | null;
        residents: {
          id: string;
          name: string;
          resident_code: string;
          drive_folder_id: string | null;
        } | null;
      }[]
    >();

  const procedureRow = procedure?.[0];
  if (procedureError || !procedureRow || !procedureRow.residents) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.procedureNotFound }, { status: 404 });
  }

  const residentRow = procedureRow.residents;

  // record_attachment() would be rejected by the deceased lock (migration
  // 0026) — but only after the file had already been uploaded, leaving it
  // orphaned in Drive. Stop before touching Drive at all.
  const { data: state } = await supabase
    .from("resident_current_state")
    .select("is_deceased")
    .eq("resident_id", residentRow.id)
    .limit(1)
    .returns<{ is_deceased: boolean }[]>();
  if (state?.[0]?.is_deceased) {
    return NextResponse.json(
      { error: (await getT()).t.uploads.errors.residentDied },
      { status: 409 },
    );
  }

  const drive = getDriveClient();
  let folders: Awaited<ReturnType<typeof ensureResidentMedicalFolder>>;
  try {
    folders = await ensureResidentMedicalFolder(drive, residentRow, procedureRow.date);
  } catch (err) {
    // The shelter's Drive is DISCONNECTED (not never connected): keep the record and hold the file; the drain attaches it (#emhld t18, t19).
    if (!holdableUpload(err)) throw err;
    const { t } = await getT();
    const held = await holdRecordUpload(file, mimeType, { type: "procedure", id: procedureId, date: procedureRow.date, note: null });
    if (held === "held" || held === "already") return NextResponse.json({ held: true }, { status: 202 });
    return NextResponse.json({ error: t.refusals[held === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
  }
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = folders;

  if (isNewResidentFolder) {
    await supabase
      .from("residents")
      .update({ drive_folder_id: residentFolderId })
      .eq("id", residentRow.id);
  }

  const fileName = uploadFileName({ type: procedureRow.procedure_types?.name ?? "Procedure", originalName: file.name, date: procedureRow.date });
  const driveFileId = await uploadImageToFolder(drive, uploadFolderId, {
    name: fileName,
    mimeType,
    content: file,
  });

  // sub_folder keeps the folder the file actually landed in, so the
  // deceased archive can point at it even if the type is renamed later.
  const { data: recordResult, error: recordError } = await supabase.rpc(
    "record_attachment",
    {
      p_owner_type: "procedure",
      p_owner_id: procedureId,
      p_drive_file_id: driveFileId,
      p_file_name: fileName,
      p_sub_folder: medicalSubFolder(procedureRow.date),
      p_date_taken: procedureRow.date,
    },
  );

  if (recordError) {
    // record_attachment raises keys since 0365; dbRefusal() words them in the reader's language.
    return NextResponse.json({ error: dbRefusal("procedures.attachments.record", recordError, (await getT()).t).error }, { status: 500 });
  }

  const row = (recordResult as { attachment: { id: string } }[])[0];
  await markUploadConnected();

  return NextResponse.json({
    attachmentId: row.attachment.id,
    driveFileId,
    fileName,
    mimeType,
    fileUrl: driveImageUrl(driveFileId),
  });
}

// A Drive failure answers in a sentence rather than a bare 500 (drive-errors.ts).
export const POST = withDriveErrors(handlePost);
