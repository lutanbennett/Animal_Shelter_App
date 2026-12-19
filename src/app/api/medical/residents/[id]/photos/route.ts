import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { ensureResidentPhotosFolder, getDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { driveImageUrl, photoCategoriesFor } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { todayIso } from "@/lib/format";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";

/**
 * Add Medical Photos, the sibling of /api/residents/[id]/photos for a login that cannot read
 * `residents` (the Head of Medical; docs/decisions/2026-10-04-medical-jobs-app.md).
 *
 * The staff route selects from `residents`, reads `resident_current_state` and `.update()`s the
 * resident's Drive folder: three things a volunteer-based role can do none of (0134, 0140). This
 * one reads the resident through `medical_photo_residents` and writes the folder through
 * `set_resident_drive_folder()`, and is narrower on purpose: Medical folder only, today's date,
 * no adopter's photo, and an open (not deceased) record. The database enforces the Medical-only
 * scope too (`record_attachment()`, 0140); the route refuses first because Drive is not RLS and an
 * upload followed by a refused record leaves an orphan file.
 *
 * Deceased: the staff route keeps photos open after death and regenerates the archive. That
 * needs reads she does not have, so this route refuses and the page says to ask Management.
 */

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const CATEGORY = "Medical";

async function handlePost(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id } = await params;
  const { t } = await getT();
  const e = t.medicalJobs.photos.errors;

  const perms = await loadPermissions();
  if (!can(perms, "photos.medical_add")) {
    return NextResponse.json({ error: e.notAuthorized }, { status: 403 });
  }
  // Whoever can file in Medical at all; the role's own scope is checked again in the database.
  if (!photoCategoriesFor(perms).includes(CATEGORY)) {
    return NextResponse.json({ error: e.onlyMedical }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.noFile }, { status: 400 });
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json({ error: `Unsupported file type: ${file.type || "unknown"}.` }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.tooLarge }, { status: 400 });
  }
  const mimeType = await checkFileSignature(file, ALLOWED_MIME_TYPES);
  if (!mimeType) {
    return NextResponse.json(
      { error: t.uploads.notReadable(file.name, formatNames(ALLOWED_MIME_TYPES)) },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: rows, error: residentError } = await supabase
    .from("medical_photo_residents")
    .select("id, name, resident_code, drive_folder_id, is_deceased")
    .eq("id", id)
    .limit(1)
    .returns<{ id: string; name: string; resident_code: string; drive_folder_id: string | null; is_deceased: boolean }[]>();
  const resident = rows?.[0];
  if (residentError || !resident) {
    return NextResponse.json({ error: e.notFound }, { status: 404 });
  }
  if (resident.is_deceased) {
    return NextResponse.json({ error: e.closed }, { status: 409 });
  }

  const dateTaken = todayIso();
  const drive = getDriveClient();
  let folders: Awaited<ReturnType<typeof ensureResidentPhotosFolder>>;
  try {
    folders = await ensureResidentPhotosFolder(drive, resident, CATEGORY, dateTaken);
  } catch (err) {
    // The shelter's Drive is DISCONNECTED (not never connected): hold the file; the drain files it UNAPPROVED where the live route would (0217/0346) (#hldrs t1).
    if (!holdableUpload(err)) throw err;
    const held = await holdRecordUpload(file, mimeType, {
      type: "resident_photo", id, date: dateTaken, note: null, folder: CATEGORY, profile: true, // the drain sets it only if none yet and never from Medical
    });
    if (held === "held" || held === "already") return NextResponse.json({ held: true }, { status: 202 });
    return NextResponse.json({ error: t.refusals[held === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
  }
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = folders;
  if (isNewResidentFolder) {
    const { error } = await supabase.rpc("set_resident_drive_folder", {
      p_resident_id: id,
      p_folder_id: residentFolderId,
    });
    if (error) return NextResponse.json({ error: dbRefusal("medical.photos.driveFolder", error, t).error }, { status: 500 });
  }

  const fileName = uploadFileName({ type: "Medical photo", originalName: file.name, date: dateTaken });
  const driveFileId = await uploadImageToFolder(drive, uploadFolderId, {
    name: fileName,
    mimeType,
    content: file,
  });

  const { data: recordResult, error: recordError } = await supabase.rpc("record_attachment", {
    p_owner_type: "resident",
    p_owner_id: id,
    p_drive_file_id: driveFileId,
    p_file_name: fileName,
    p_sub_folder: CATEGORY,
    p_date_taken: dateTaken,
    p_adoption_update_id: null,
  });
  if (recordError) {
    // record_attachment raises keys since 0365; dbRefusal() words them in the reader's language.
    return NextResponse.json({ error: dbRefusal("medical.photos.record", recordError, t).error }, { status: 500 });
  }
  const row = (recordResult as { attachment: { id: string }; is_profile: boolean }[])[0];
  await markUploadConnected();

  return NextResponse.json({
    attachmentId: row.attachment.id,
    driveFileId,
    fileName,
    isProfile: row.is_profile,
    thumbnailUrl: driveImageUrl(driveFileId),
  });
}

export const POST = withDriveErrors(handlePost);
