import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { MAX_VIDEO_BYTES, VIDEO_MIME_TYPES } from "@/lib/uploads/limits";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { ensureResidentAdoptionUpdateFolder, ensureResidentPhotosFolder, getDriveClient } from "@/lib/google/drive";
import { dateToYyyymmdd, photoCategoriesFor, type PhotoCategory } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/**
 * Step 1 of a video upload (docs/decisions/2026-10-20-videos-uploaded-straight-to-drive.md): the browser says
 * what it is about to send, this route checks it as the photo route checks a photo, opens a Drive resumable
 * upload session in the right folder and hands the session's address back. The video itself never passes
 * through the app, so the 15 MB photo cap and the Worker's and the Pi's request-size limits do not apply.
 * The service-role client is used only for video_uploads (service role only, 0229), after the permission check.
 */
async function handlePost(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id } = await params;
  const { t } = await getT();

  // Drive is not RLS-protected, so this runs before any Drive call.
  const perms = await loadPermissions();
  // An adopter's video is asked of resident.adoption_news (below); anything else of photos.resident_add.
  if (!can(perms, "photos.resident_add") && !can(perms, "resident.adoption_news")) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }

  const origin = request.headers.get("origin");
  if (!origin) return NextResponse.json({ error: "Missing origin." }, { status: 400 });

  let body: { fileName?: unknown; mimeType?: unknown; size?: unknown; category?: unknown; dateTaken?: unknown; adoptionUpdateId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { fileName, mimeType, size, category, dateTaken, adoptionUpdateId } = body;

  if (typeof fileName !== "string" || !fileName.trim()) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.noFile }, { status: 400 });
  }
  if (typeof mimeType !== "string" || !VIDEO_MIME_TYPES.has(mimeType)) {
    return NextResponse.json({ error: t.photos.videos.errors.wrongType(fileName) }, { status: 400 });
  }
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.noFile }, { status: 400 });
  }
  if (size > MAX_VIDEO_BYTES) {
    return NextResponse.json({ error: t.photos.videos.errors.tooBig(fileName) }, { status: 400 });
  }

  // A video an adopter sent (AdoptionUpdateForm) carries its update's id and posts no category; it is filed under
  // Adoption updates/<YYYYMMDD>/ exactly as the photo route files an adopter's photo, with the same refusals.
  if (adoptionUpdateId !== undefined && (typeof adoptionUpdateId !== "string" || !adoptionUpdateId)) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.invalidAdoptionUpdate }, { status: 400 });
  }
  // 0311: the login that may write an adoption update may illustrate it (record_attachment agrees); refuse before Drive is touched.
  if (adoptionUpdateId && !can(perms, "resident.adoption_news")) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  const categories = adoptionUpdateId ? [] : photoCategoriesFor(perms);
  if (!adoptionUpdateId && (categories.length === 0 || !can(perms, "photos.resident_add"))) {
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  const onlyFolder = categories.length === 1 ? categories[0] : null;
  if (onlyFolder && (adoptionUpdateId || category !== onlyFolder)) {
    return NextResponse.json({ error: t.photos.errors.onlyFolder(onlyFolder) }, { status: 403 });
  }
  if (!adoptionUpdateId && (typeof category !== "string" || !categories.includes(category as PhotoCategory))) {
    return NextResponse.json({ error: `Folder must be one of: ${categories.join(", ")}.` }, { status: 400 });
  }
  if (typeof dateTaken !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateTaken)) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.dateTakenInvalid }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: resident, error: residentError } = await supabase
    .from("residents")
    .select("id, name, resident_code, drive_folder_id")
    .eq("id", id)
    .limit(1)
    .returns<{ id: string; name: string; resident_code: string; drive_folder_id: string | null }[]>();
  const residentRow = resident?.[0];
  if (residentError || !residentRow) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.residentNotFound }, { status: 404 });
  }

  let updateReceivedOn: string | null = null;
  if (typeof adoptionUpdateId === "string") {
    const { data: updateRows } = await supabase
      .from("adoption_updates")
      .select("id, received_on")
      .eq("id", adoptionUpdateId)
      .eq("resident_id", id)
      .limit(1)
      .returns<{ id: string; received_on: string }[]>();
    if (!updateRows?.[0]) return NextResponse.json({ error: t.adoptionUpdates.errors.notFound }, { status: 404 });
    updateReceivedOn = updateRows[0].received_on;
  }
  const subFolder = updateReceivedOn ? dateToYyyymmdd(updateReceivedOn) : (category as PhotoCategory);

  const drive = getDriveClient();
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = updateReceivedOn
    ? await ensureResidentAdoptionUpdateFolder(drive, residentRow, subFolder)
    : await ensureResidentPhotosFolder(drive, residentRow, subFolder, dateTaken);
  if (isNewResidentFolder) {
    await supabase.from("residents").update({ drive_folder_id: residentFolderId }).eq("id", id);
  }

  const driveName = uploadFileName({
    type: updateReceivedOn ? "Adoption video" : `${category} video`,
    originalName: fileName,
    date: updateReceivedOn ?? dateTaken,
  });
  const uploadUrl = await drive.startResumableUpload({
    name: driveName,
    mimeType,
    parentId: uploadFolderId,
    size,
    origin,
  });

  const shelterId = await actingShelterId();
  if (!shelterId) return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  const { data: userData } = await supabase.auth.getUser();
  const { data: row, error } = await createAdminClient()
    .from("video_uploads")
    .insert({
      shelter_id: shelterId,
      resident_id: id,
      sub_folder: subFolder,
      file_name: driveName,
      mime_type: mimeType,
      size_bytes: size,
      started_by: userData.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error || !row) {
    return NextResponse.json({ error: (await dbErrorTextOrNull("api.residents.id.videos.start", error)) ?? (await getT()).t.uploads.errors.couldNotStartUpload }, { status: 500 });
  }

  return NextResponse.json({ uploadId: row.id, uploadUrl });
}

export const POST = withDriveErrors(handlePost);
