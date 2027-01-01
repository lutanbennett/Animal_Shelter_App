import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient } from "@/lib/google/drive";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Step 3 of a project folder's video upload (0680, #pjvid), the twin of /api/origins/[id]/videos/finish: Drive has the whole file and
 * the browser says so. The upload row must be this login's, still open and this folder's, and Drive itself must hold a file of exactly
 * the promised size and type. Only then is the attachment recorded (record_attachment, which asks projects.photos) and marked a video
 * with its length. It is born waiting for approval (attachments_approval_stamp).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handlePost(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id } = await params;
  const { t } = await getT();
  if (!can(await loadPermissions(), "projects.photos")) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  if (!UUID.test(id)) return NextResponse.json({ error: t.uploads.errors.projectFolderNotFound }, { status: 404 });

  let body: { uploadId?: unknown; driveFileId?: unknown; durationMs?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { uploadId, driveFileId, durationMs } = body;
  if (typeof uploadId !== "string" || !UUID.test(uploadId) || typeof driveFileId !== "string" || !/^[A-Za-z0-9_-]{10,100}$/.test(driveFileId)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const shelterId = await actingShelterId();
  if (!shelterId) return NextResponse.json({ error: "Unknown upload." }, { status: 404 });
  const admin = createAdminClient();
  const { data: upload } = await admin
    .from("video_uploads")
    .select("id, owner_kind, project_folder_id, file_name, mime_type, size_bytes, state, started_by")
    .eq("id", uploadId)
    .eq("shelter_id", shelterId)
    .maybeSingle();
  if (!upload || upload.owner_kind !== "project" || upload.project_folder_id !== id || upload.state !== "started" || upload.started_by !== (userData.user?.id ?? null)) {
    return NextResponse.json({ error: "Unknown upload." }, { status: 404 });
  }

  const drive = getDriveClient();
  const file = await drive.getFile(driveFileId, "id, size, mimeType");
  if (Number(file.size) !== Number(upload.size_bytes) || file.mimeType !== upload.mime_type) {
    return NextResponse.json({ error: t.photos.videos.errors.incomplete }, { status: 400 });
  }
  await drive.recordSize(driveFileId, Number(file.size));

  const { data: recordResult, error: recordError } = await supabase.rpc("record_attachment", {
    p_owner_type: "project",
    p_owner_id: id,
    p_drive_file_id: driveFileId,
    p_file_name: upload.file_name,
    p_media_kind: "video",
  });
  if (recordError) return NextResponse.json({ error: dbRefusal("projects.videos.record", recordError, t).error }, { status: 500 });
  const attachmentId = (recordResult as { attachment: { id: string } }[])[0].attachment.id;

  const duration = typeof durationMs === "number" && Number.isFinite(durationMs) && durationMs > 0 ? Math.round(durationMs) : null;
  const { error: kindError } = await admin
    .from("attachments")
    .update({ media_kind: "video", duration_ms: duration })
    .eq("id", attachmentId)
    .eq("shelter_id", shelterId);
  if (kindError) return NextResponse.json({ error: await dbErrorText("api.projects.id.videos.finish", kindError) }, { status: 500 });

  await admin
    .from("video_uploads")
    .update({ state: "complete", attachment_id: attachmentId, finished_at: new Date().toISOString() })
    .eq("id", uploadId)
    .eq("shelter_id", shelterId);

  return NextResponse.json({ attachmentId, driveFileId });
}

export const POST = withDriveErrors(handlePost);
