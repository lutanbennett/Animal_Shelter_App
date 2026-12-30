import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { ensureOriginFolder, getDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { driveImageUrl } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { todayIso } from "@/lib/format";
import { refuseCrossSite } from "@/lib/auth/same-origin";

// Pictures only: the gallery guard (0312) refuses anything else.
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/gif"]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Adds one picture to an origin's media (0609, #ostry t4). The check is reference.origins at Edit, the activity record_attachment() and
 * the attachments policies ask for owner type 'group_origin', so the route and the database cannot disagree. The file goes to Drive under
 * Projects/Origins/<name>/ and is filed through record_attachment(). It is born waiting and is public only once approved (public_origin_media, 0674).
 */
async function handlePost(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id: originId } = await params;

  if (!can(await loadPermissions(), "reference.origins")) {
    const { t } = await getT();
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  if (!UUID.test(originId)) {
    return NextResponse.json({ error: (await getT()).t.admin.origins.notFound }, { status: 404 });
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
    const { t } = await getT();
    return NextResponse.json({ error: t.uploads.notReadable(file.name, formatNames(ALLOWED_MIME_TYPES)) }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: origin } = await supabase
    .from("group_origins")
    .select("id, name, date")
    .eq("id", originId)
    .maybeSingle<{ id: string; name: string; date: string | null }>();
  if (!origin) {
    return NextResponse.json({ error: (await getT()).t.admin.origins.notFound }, { status: 404 });
  }

  const drive = getDriveClient();
  const driveFolderId = await ensureOriginFolder(drive, origin);
  const fileName = uploadFileName({ type: "Origin photo", originalName: file.name, date: todayIso() });
  const driveFileId = await uploadImageToFolder(drive, driveFolderId, { name: fileName, mimeType, content: file });

  // The row is what makes the file reachable, so any failure after the upload removes the orphan from Drive.
  const orphan = async () => {
    try {
      await drive.deleteFile(driveFileId);
    } catch {
      // Best effort.
    }
  };

  const { data: recorded, error: recordError } = await supabase.rpc("record_attachment", {
    p_owner_type: "group_origin",
    p_owner_id: originId,
    p_drive_file_id: driveFileId,
    p_file_name: fileName,
  });
  const attachmentId = (recorded as { attachment: { id: string } }[] | null)?.[0]?.attachment.id;
  if (recordError || !attachmentId) {
    await orphan();
    // record_attachment raises keys since 0365; dbRefusal() words them in the reader's language. A missing row carries no error, so it keeps the generic words.
    const { t } = await getT();
    const words = recordError ? dbRefusal("origins.photos.record", recordError, t).error : t.uploads.errors.couldNotRecordFile;
    return NextResponse.json({ error: words }, { status: 500 });
  }

  return NextResponse.json({
    attachmentId,
    driveFileId,
    fileName,
    mimeType,
    fileUrl: driveImageUrl(driveFileId),
  });
}

// A Drive failure answers in a sentence rather than a bare 500 (drive-errors.ts).
export const POST = withDriveErrors(handlePost);
