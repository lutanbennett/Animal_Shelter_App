import { todayIso } from "@/lib/format";
import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { MAX_VIDEO_BYTES, VIDEO_MIME_TYPES } from "@/lib/uploads/limits";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient } from "@/lib/google/drive";
import { ensureProjectDriveFolder } from "@/lib/projects/drive-sync";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * Step 1 of a project folder's video upload (0680, #pjvid), the twin of /api/origins/[id]/videos/start: the browser says what it is about
 * to send, this route checks it, opens a Drive resumable upload in the folder's own Drive folder (Projects/<Category>/…/) and hands the
 * session's address back. Asks projects.photos (as the photo route does) BEFORE any Drive call. video_uploads (service role only) gets
 * owner_kind 'project' and project_folder_id.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handlePost(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { t } = await getT();
  if (!can(await loadPermissions(), "projects.photos")) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }

  const { id: folderId } = await params;
  if (!UUID.test(folderId)) return NextResponse.json({ error: t.uploads.errors.projectFolderNotFound }, { status: 404 });

  const origin = request.headers.get("origin");
  if (!origin) return NextResponse.json({ error: "Missing origin." }, { status: 400 });

  let body: { fileName?: unknown; mimeType?: unknown; size?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { fileName, mimeType, size } = body;

  if (typeof fileName !== "string" || !fileName.trim()) {
    return NextResponse.json({ error: t.uploads.errors.noFile }, { status: 400 });
  }
  if (typeof mimeType !== "string" || !VIDEO_MIME_TYPES.has(mimeType)) {
    return NextResponse.json({ error: t.photos.videos.errors.wrongType(fileName) }, { status: 400 });
  }
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
    return NextResponse.json({ error: t.uploads.errors.noFile }, { status: 400 });
  }
  if (size > MAX_VIDEO_BYTES) {
    return NextResponse.json({ error: t.photos.videos.errors.tooBig(fileName) }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: folderRow } = await supabase.from("project_folders").select("id").eq("id", folderId).maybeSingle<{ id: string }>();
  if (!folderRow) return NextResponse.json({ error: t.uploads.errors.projectFolderNotFound }, { status: 404 });

  const drive = getDriveClient();
  const driveFolderId = await ensureProjectDriveFolder(supabase, drive, folderId);
  const driveName = uploadFileName({ type: "Project", originalName: fileName, date: todayIso() });
  const uploadUrl = await drive.startResumableUpload({ name: driveName, mimeType, parentId: driveFolderId, size, origin });

  const shelterId = await actingShelterId();
  if (!shelterId) return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  const { data: userData } = await supabase.auth.getUser();
  const { data: row, error } = await createAdminClient()
    .from("video_uploads")
    .insert({
      shelter_id: shelterId,
      owner_kind: "project",
      resident_id: null,
      project_folder_id: folderId,
      sub_folder: "Projects",
      file_name: driveName,
      mime_type: mimeType,
      size_bytes: size,
      started_by: userData.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error || !row) {
    return NextResponse.json({ error: (await dbErrorTextOrNull("api.projects.id.videos.start", error)) ?? t.uploads.errors.couldNotStartUpload }, { status: 500 });
  }

  return NextResponse.json({ uploadId: row.id, uploadUrl });
}

export const POST = withDriveErrors(handlePost);
