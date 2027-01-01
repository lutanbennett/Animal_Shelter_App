import { todayIso } from "@/lib/format";
import { uploadFileName } from "@/lib/google/drive-names";
import { driveRootFolderId } from "@/lib/shelter-settings";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { ensurePendingFolder, mayFilePending, readPendingTarget } from "@/lib/photos/pending-target";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";

/**
 * A photo tagged to an ENCLOSURE because the person did not know which resident it is (0218). The sibling of
 * /api/photos/shelter/[id], with no resident and no service role at all: the file goes to `Unsorted/<enclosure>` in
 * Drive, and a `pending_photos` row is inserted as the login (RLS and `can_file_pending_photo()` decide).
 *
 * It does not call record_attachment(): an unassigned photo is not an attachment of anything and is never public. The
 * row has no approval state to set. docs/decisions/2026-10-17-pending-photos-schema.md,
 * docs/decisions/2026-10-17-enclosure-photos-app.md.
 *
 * Order: Drive first (the row needs the file's id), then the row. If the row is refused, the file just uploaded is
 * moved to Drive's bin, so a refused photo does not leave a file nothing names.
 */

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

async function handlePost(request: Request) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { t } = await getT();

  // Drive is not RLS-protected, so this runs before any Drive call.
  const perms = await loadPermissions();
  if (!mayFilePending(perms)) {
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
  const mimeType = await checkFileSignature(file, ALLOWED_MIME_TYPES);
  if (!mimeType) {
    return NextResponse.json(
      { error: t.uploads.notReadable(file.name, formatNames(ALLOWED_MIME_TYPES)) },
      { status: 400 },
    );
  }

  // The place, and the type it will be filed as when the animal is picked (checked in pending-target.ts, shared with the video routes).
  const supabase = await createClient();
  const target = await readPendingTarget(supabase, perms, t, {
    enclosureId: formData.get("enclosureId"),
    zoneId: formData.get("zoneId"),
    photoType: formData.get("photoType"),
  });
  if ("error" in target) return NextResponse.json({ error: target.error }, { status: target.status });
  const { enclosureId, zoneId, photoType, folderName } = target;

  const dateTaken = todayIso();
  let drive: ReturnType<typeof getDriveClient>;
  let driveFileId: string;
  let fileName: string;
  try {
    const rootId = await driveRootFolderId();
    if (!rootId) throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
    drive = getDriveClient();
    const enclosureFolderId = await ensurePendingFolder(drive, rootId, folderName);
    fileName = uploadFileName({ type: `${photoType} photo`, originalName: file.name, date: dateTaken });
    driveFileId = await uploadImageToFolder(drive, enclosureFolderId, {
      name: fileName,
      mimeType,
      content: file,
    });
  } catch (err) {
    // The shelter's Drive is DISCONNECTED (not never connected): hold the photo with no resident; the drain files it in the folder above and makes the one pending_photos row, as this route does (#hldrs t3, 0587).
    if (!holdableUpload(err)) throw err;
    const held = await holdRecordUpload(file, mimeType, { type: "pending_photo", id: enclosureId, zoneId, folder: photoType, date: dateTaken, note: null });
    if (held === "held" || held === "already") return NextResponse.json({ held: true }, { status: 202 });
    return NextResponse.json({ error: t.refusals[held === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
  }

  const { data: user } = await supabase.auth.getUser();
  const { error: insertError } = await supabase.from("pending_photos").insert({
    enclosure_id: enclosureId,
    zone_id: zoneId,
    photo_type: photoType,
    drive_file_id: driveFileId,
    file_name: fileName,
    uploaded_by: user.user?.id,
  });
  if (insertError) {
    try {
      await drive.trashFile(driveFileId);
    } catch {
      /* the file is in Unsorted/<enclosure or No place given> where only someone browsing Drive would meet it; the answer below still says it was not saved */
    }
    return NextResponse.json({ error: t.addPhotos.errors.notSaved }, { status: 500 });
  }

  await markUploadConnected();
  return NextResponse.json({ driveFileId, fileName });
}

// A Drive failure answers in a sentence rather than a bare 500 (drive-errors.ts).
export const POST = withDriveErrors(handlePost);
