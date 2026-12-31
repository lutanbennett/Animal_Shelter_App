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
 * Step 3 of an origin's video upload (0609, #ostry t4), the origin twin of /api/residents/[id]/videos/finish: Drive has the whole file
 * and the browser says so. The upload row must be this login's, still open and this origin's, and Drive itself must hold a file of
 * exactly the promised size and type. Only then is the attachment recorded (record_attachment, which asks reference.origins) and
 * marked a video with its length.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handlePost(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id } = await params;
  const { t } = await getT();
  if (!can(await loadPermissions(), "reference.origins")) {
    return NextResponse.json({ error: t.admin.origins.errors.notAllowed }, { status: 403 });
  }
  if (!UUID.test(id)) return NextResponse.json({ error: t.admin.origins.notFound }, { status: 404 });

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
    .select("id, owner_kind, origin_id, file_name, mime_type, size_bytes, state, started_by")
    .eq("id", uploadId)
    .eq("shelter_id", shelterId)
    .maybeSingle();
  if (!upload || upload.owner_kind !== "group_origin" || upload.origin_id !== id || upload.state !== "started" || upload.started_by !== (userData.user?.id ?? null)) {
    return NextResponse.json({ error: "Unknown upload." }, { status: 404 });
  }

  const drive = getDriveClient();
  const file = await drive.getFile(driveFileId, "id, size, mimeType");
  if (Number(file.size) !== Number(upload.size_bytes) || file.mimeType !== upload.mime_type) {
    return NextResponse.json({ error: t.photos.videos.errors.incomplete }, { status: 400 });
  }
  await drive.recordSize(driveFileId, Number(file.size));

  const { data: recordResult, error: recordError } = await supabase.rpc("record_attachment", {
    p_owner_type: "group_origin",
    p_owner_id: id,
    p_drive_file_id: driveFileId,
    p_file_name: upload.file_name,
    p_media_kind: "video",
  });
  if (recordError) return NextResponse.json({ error: dbRefusal("origins.videos.record", recordError, t).error }, { status: 500 });
  const attachmentId = (recordResult as { attachment: { id: string } }[])[0].attachment.id;

  const duration = typeof durationMs === "number" && Number.isFinite(durationMs) && durationMs > 0 ? Math.round(durationMs) : null;
  const { error: kindError } = await admin
    .from("attachments")
    .update({ media_kind: "video", duration_ms: duration })
    .eq("id", attachmentId)
    .eq("shelter_id", shelterId);
  if (kindError) return NextResponse.json({ error: await dbErrorText("api.origins.id.videos.finish", kindError) }, { status: 500 });

  await admin
    .from("video_uploads")
    .update({ state: "complete", attachment_id: attachmentId, finished_at: new Date().toISOString() })
    .eq("id", uploadId)
    .eq("shelter_id", shelterId);

  return NextResponse.json({ attachmentId, driveFileId });
}

export const POST = withDriveErrors(handlePost);
