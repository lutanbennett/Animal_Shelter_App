import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { todayIso } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { MAX_VIDEO_BYTES, VIDEO_MIME_TYPES } from "@/lib/uploads/limits";
import { getT } from "@/lib/i18n/get-t";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient } from "@/lib/google/drive";
import { driveRootFolderId } from "@/lib/shelter-settings";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { ensurePendingFolder, mayFilePending, readPendingTarget } from "@/lib/photos/pending-target";

/**
 * Step 1 of a video with no animal's name (#phtyp): the checks of /api/photos/pending, then a Drive resumable session in
 * Unsorted/<place>. There is no video_uploads row (its owner_kind has no value for this): what was agreed here is written on the
 * session as appProperties, which only this app's Drive client can set, and finish reads it back from the file.
 */
async function handlePost(request: Request) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { t } = await getT();
  // Drive is not RLS-protected, so this runs before any Drive call.
  const perms = await loadPermissions();
  if (!mayFilePending(perms)) return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });

  const origin = request.headers.get("origin");
  if (!origin) return NextResponse.json({ error: "Missing origin." }, { status: 400 });
  let body: { fileName?: unknown; mimeType?: unknown; size?: unknown; enclosureId?: unknown; zoneId?: unknown; photoType?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { fileName, mimeType, size } = body;
  if (typeof fileName !== "string" || !fileName.trim()) return NextResponse.json({ error: t.uploads.errors.noFile }, { status: 400 });
  if (typeof mimeType !== "string" || !VIDEO_MIME_TYPES.has(mimeType)) {
    return NextResponse.json({ error: t.photos.videos.errors.wrongType(fileName) }, { status: 400 });
  }
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) return NextResponse.json({ error: t.uploads.errors.noFile }, { status: 400 });
  if (size > MAX_VIDEO_BYTES) return NextResponse.json({ error: t.photos.videos.errors.tooBig(fileName) }, { status: 400 });

  const supabase = await createClient();
  const target = await readPendingTarget(supabase, perms, t, body as { enclosureId: unknown; zoneId: unknown; photoType: unknown });
  if ("error" in target) return NextResponse.json({ error: target.error }, { status: target.status });

  const shelterId = await actingShelterId();
  const { data: user } = await supabase.auth.getUser();
  if (!shelterId || !user.user) return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });

  const rootId = await driveRootFolderId();
  if (!rootId) throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  const drive = getDriveClient();
  const folderId = await ensurePendingFolder(drive, rootId, target.folderName);
  const uploadUrl = await drive.startResumableUpload({
    name: uploadFileName({ type: `${target.photoType} video`, originalName: fileName, date: todayIso() }),
    mimeType,
    parentId: folderId,
    size,
    origin,
    appProperties: {
      pendingBy: user.user.id,
      shelter: shelterId,
      type: target.photoType,
      bytes: String(size),
      ...(target.enclosureId ? { enclosure: target.enclosureId } : {}),
      ...(target.zoneId ? { zone: target.zoneId } : {}),
    },
  });
  return NextResponse.json({ uploadUrl });
}

export const POST = withDriveErrors(handlePost);
