import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { VIDEO_MIME_TYPES } from "@/lib/uploads/limits";
import { getT } from "@/lib/i18n/get-t";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient } from "@/lib/google/drive";
import { photoCategoriesFor, type PhotoCategory } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { mayFilePending } from "@/lib/photos/pending-target";
import { markUploadConnected } from "@/lib/holding/app-holding";

/**
 * Step 3 of a video with no animal's name: Drive has the whole file. The browser is not taken at its word: the file must carry the
 * start step's stamp for this login and shelter, and be the promised size and a video. Then the pending_photos row is inserted as
 * the login (RLS decides), and the stamp is cleared so the same file cannot be finished twice.
 */
async function handlePost(request: Request) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { t } = await getT();
  const perms = await loadPermissions();
  if (!mayFilePending(perms)) return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });

  let body: { driveFileId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { driveFileId } = body;
  if (typeof driveFileId !== "string" || !/^[A-Za-z0-9_-]{10,100}$/.test(driveFileId)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  const shelterId = await actingShelterId();
  const drive = getDriveClient();
  const file = await drive.getFile(driveFileId, "id, name, size, mimeType, appProperties");
  const stamp = file.appProperties ?? {};
  if (!user.user || !shelterId || stamp.pendingBy !== user.user.id || stamp.shelter !== shelterId) {
    return NextResponse.json({ error: "Unknown upload." }, { status: 404 });
  }
  if (!photoCategoriesFor(perms).includes(stamp.type as PhotoCategory) || stamp.type === "Medical") {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  if (Number(file.size) !== Number(stamp.bytes) || !VIDEO_MIME_TYPES.has(file.mimeType ?? "")) {
    return NextResponse.json({ error: t.photos.videos.errors.incomplete }, { status: 400 });
  }
  await drive.recordSize(driveFileId, Number(file.size));

  const { error } = await supabase.from("pending_photos").insert({
    enclosure_id: stamp.enclosure ?? null,
    zone_id: stamp.zone ?? null,
    photo_type: stamp.type,
    media_kind: "video",
    drive_file_id: driveFileId,
    file_name: file.name ?? null,
    uploaded_by: user.user.id,
  });
  if (error) {
    try {
      await drive.trashFile(driveFileId);
    } catch {
      /* left in Unsorted/<place>; the answer still says it was not saved */
    }
    return NextResponse.json({ error: t.addPhotos.errors.notSaved }, { status: 500 });
  }
  try {
    await drive.setAppProperties(driveFileId, { pendingBy: null });
  } catch {
    /* the row is saved; a replay would only make a second waiting card for the same file */
  }
  await markUploadConnected();
  return NextResponse.json({ driveFileId });
}

export const POST = withDriveErrors(handlePost);
