import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal, REFUSAL_KEY } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { ensureResidentPhotosFolder, getDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { driveImageUrl, photoCategoriesFor } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { todayIso } from "@/lib/format";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";

/**
 * Add Shelter Photos, the upload route for a login that holds photos.shelter_add and nothing wider (a volunteer).
 * The sibling of /api/residents/[id]/photos and /api/medical/residents/[id]/photos, narrower than both on purpose:
 * the Shelter folder only, today's date, no adopter's photo, an open (not deceased, not adopted) resident.
 *
 * Why its own route: the staff route reads `residents` and writes its Drive folder id, and a volunteer reads only
 * `resident_who_and_where` (0134), so the staff route answers "Resident not found". Here the login is authorised
 * first (shelter_add, the Shelter folder, and the resident is one it can see through who-and-where), and only then
 * do two narrow database functions (0219) read and, once, write the resident's Drive folder id: the one thing the login cannot do for
 * itself. The photo is recorded as the login (record_attachment), so 0217's trigger marks it WAITING and the 0152
 * folder guards still refuse it anywhere but Shelter. Nothing here can publish a photo.
 */

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const CATEGORY = "Shelter";

async function handlePost(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id } = await params;
  const { t } = await getT();

  // Drive is not RLS-protected, so this runs before any Drive call.
  const perms = await loadPermissions();
  if (!can(perms, "photos.shelter_add") || !photoCategoriesFor(perms).includes(CATEGORY)) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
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
  // The browser's type is a guess from the name; the bytes decide (file-signature.ts).
  const mimeType = await checkFileSignature(file, ALLOWED_MIME_TYPES);
  if (!mimeType) {
    return NextResponse.json(
      { error: t.uploads.notReadable(file.name, formatNames(ALLOWED_MIME_TYPES)) },
      { status: 400 },
    );
  }
  // This login files into Shelter and nowhere else, and never an adopter's photo.
  if (formData.get("category") !== CATEGORY || formData.get("adoptionUpdateId")) {
    return NextResponse.json({ error: t.photos.errors.onlyFolder(CATEGORY) }, { status: 403 });
  }

  // The resident must be one this login can see: the same view the picker reads.
  const supabase = await createClient();
  const { data: rows, error: residentError } = await supabase
    .from("resident_who_and_where")
    .select("id, name, resident_code, current_status")
    .eq("id", id)
    .limit(1)
    .returns<{ id: string; name: string; resident_code: string | null; current_status: string | null }[]>();
  const resident = rows?.[0];
  if (residentError || !resident || !resident.resident_code) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.residentNotFound }, { status: 404 });
  }
  if (resident.current_status === "Deceased" || resident.current_status === "Adopted") {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 409 });
  }

  // The database answers for this login (shelter_add is checked inside the function), no service role.
  const { data: folderData, error: folderError } = await supabase.rpc("shelter_photo_folder", { p_resident_id: id });
  const folderRows = folderData as { resident_found: boolean; drive_folder_id: string | null }[] | null;
  if (folderError && REFUSAL_KEY.test(folderError.message ?? "")) {
    return NextResponse.json({ error: dbRefusal("photos.shelter.folder", folderError, t).error }, { status: 403 });
  }
  if (folderError || !folderRows?.[0]?.resident_found) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.residentNotFound }, { status: 404 });
  }

  const dateTaken = todayIso();
  const drive = getDriveClient();
  let folders: Awaited<ReturnType<typeof ensureResidentPhotosFolder>>;
  try {
    folders = await ensureResidentPhotosFolder(
      drive,
      { name: resident.name, resident_code: resident.resident_code, drive_folder_id: folderRows[0].drive_folder_id },
      CATEGORY,
      dateTaken,
    );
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
    // Only when there is none: the function writes where drive_folder_id is null, so it can never repoint a resident.
    const { error: setFolderError } = await supabase.rpc("set_shelter_photo_folder", { p_resident_id: id, p_folder_id: residentFolderId });
    if (setFolderError) {
      return NextResponse.json({ error: dbRefusal("photos.shelter.setFolder", setFolderError, t).error }, { status: 403 });
    }
  }

  const fileName = uploadFileName({ type: "Shelter photo", originalName: file.name, date: dateTaken });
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
    return NextResponse.json({ error: dbRefusal("photos.shelter.record", recordError, t).error }, { status: 500 });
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

// A Drive failure answers in a sentence rather than a bare 500 (drive-errors.ts).
export const POST = withDriveErrors(handlePost);
