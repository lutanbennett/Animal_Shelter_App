import { todayIso } from "@/lib/format";
import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { driveImageUrl } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { ensureProjectDriveFolder } from "@/lib/projects/drive-sync";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/gif",
  "application/pdf",
]);

/**
 * Adds one photo (or a PDF — a poster, a press cutting) to a project
 * folder. The file lands in the folder's own Drive folder, mirroring the
 * tree (Projects/<Category>/<…>/), and is recorded on `attachments` as
 * owner_type 'project' so the photo proxy serves it.
 *
 * Same shape as the maintenance route: role gate before any Drive call,
 * type/size checks, then Drive, then the row. Volunteers may add photos
 * (volunteer_rw_attachments, 0001) even though they can't create folders —
 * that's the intended split.
 */
async function handlePost(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id: folderId } = await params;

  if (!can(await loadPermissions(), "projects.photos")) {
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
    return NextResponse.json({ error: (await getT()).t.uploads.errors.tooLarge }, { status: 400 });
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
  const { data: folders, error: folderError } = await supabase
    .from("project_folders")
    .select("id, parent_folder_id")
    .eq("id", folderId)
    .limit(1)
    .returns<{ id: string; parent_folder_id: string | null }[]>();

  const folder = folders?.[0];
  if (folderError || !folder) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.projectFolderNotFound }, { status: 404 });
  }

  const drive = getDriveClient();
  const driveFolderId = await ensureProjectDriveFolder(supabase, drive, folderId);

  const fileName = uploadFileName({ type: "Project", originalName: file.name, date: todayIso() });
  const driveFileId = await uploadImageToFolder(drive, driveFolderId, {
    name: fileName,
    mimeType,
    content: file,
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: inserted, error: insertError } = await supabase
    .from("attachments")
    .insert({
      owner_type: "project",
      owner_id: folderId,
      drive_file_id: driveFileId,
      file_name: fileName,
      uploaded_by: user?.id ?? null,
    })
    .select("id")
    .limit(1)
    .returns<{ id: string }[]>();

  const row = inserted?.[0];
  if (insertError || !row) {
    // The row is what makes the file reachable (the photo proxy only serves
    // known IDs), so a failed insert means an orphan in Drive — remove it.
    try {
      await drive.deleteFile(driveFileId);
    } catch {
      // Best effort.
    }
    return NextResponse.json(
      { error: (await dbErrorTextOrNull("api.projects.id.photos", insertError)) ?? (await getT()).t.uploads.errors.couldNotRecordFile },
      { status: 500 },
    );
  }

  return NextResponse.json({
    attachmentId: row.id,
    driveFileId,
    fileName,
    mimeType,
    fileUrl: driveImageUrl(driveFileId),
  });
}

// A Drive failure answers in a sentence rather than a bare 500 (drive-errors.ts).
export const POST = withDriveErrors(handlePost);
