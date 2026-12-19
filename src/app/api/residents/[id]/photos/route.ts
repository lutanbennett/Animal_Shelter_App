import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { refreshDeceasedArchiveIfNeeded } from "@/lib/archive/refresh-deceased-archive";
import {
  ensureResidentAdoptionUpdateFolder,
  ensureResidentPhotosFolder,
  getDriveClient,
  uploadImageToFolder,
} from "@/lib/google/drive";
import {
  dateToYyyymmdd,
  driveImageUrl,
  photoCategoriesFor,
  type PhotoCategory,
} from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

async function handlePost(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id } = await params;

  // Drive is not RLS-protected, so this runs before any Drive call.
  const perms = await loadPermissions();
  // An adopter's photo is asked of resident.adoption_news (below); anything else of photos.resident_add.
  if (!can(perms, "photos.resident_add") && !can(perms, "resident.adoption_news")) {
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
    return NextResponse.json(
      { error: (await getT()).t.uploads.errors.tooLarge },
      { status: 400 },
    );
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

  // A photo an adopter sent is tagged with its update (0097) and filed
  // under Adoption updates/<YYYYMMDD>/ instead of a Photos category, so it
  // posts no category. Everything else about the upload is the same.
  const adoptionUpdateId = formData.get("adoptionUpdateId");
  if (adoptionUpdateId !== null && (typeof adoptionUpdateId !== "string" || !adoptionUpdateId)) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.invalidAdoptionUpdate }, { status: 400 });
  }

  // The route is what refuses, not only the form. A role with one folder
  // (a doctor: Medical) files there and nowhere else — so not an adopter's
  // photo either, which has no category and a folder of its own; the hub
  // never offers a doctor one.
  // 0311: the person who may write an adoption update may illustrate it, and nothing more: the file waits for approval
  // (0309) and record_attachment checks the update is this resident's and the folder is its own.
  const illustrates = typeof adoptionUpdateId === "string" && can(perms, "resident.adoption_news");
  if (adoptionUpdateId && !illustrates) {
    const { t } = await getT();
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  const categories = illustrates ? [] : photoCategoriesFor(perms);
  if (!illustrates && (categories.length === 0 || !can(perms, "photos.resident_add"))) {
    const { t } = await getT();
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  const onlyFolder = categories.length === 1 ? categories[0] : null;
  const category = formData.get("category");
  if (
    onlyFolder &&
    (adoptionUpdateId || category !== onlyFolder)
  ) {
    const { t } = await getT();
    return NextResponse.json({ error: t.photos.errors.onlyFolder(onlyFolder) }, { status: 403 });
  }
  if (
    !adoptionUpdateId &&
    (typeof category !== "string" || !categories.includes(category as PhotoCategory))
  ) {
    return NextResponse.json(
      { error: `Folder must be one of: ${categories.join(", ")}.` },
      { status: 400 },
    );
  }

  const dateTaken = formData.get("dateTaken");
  if (typeof dateTaken !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateTaken)) {
    return NextResponse.json(
      { error: (await getT()).t.uploads.errors.dateTakenInvalid },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const [
    { data: resident, error: residentError },
    { data: state },
    { data: update },
  ] = await Promise.all([
    supabase
      .from("residents")
      .select("id, name, resident_code, drive_folder_id")
      .eq("id", id)
      .limit(1)
      .returns<
        { id: string; name: string; resident_code: string; drive_folder_id: string | null }[]
      >(),
    supabase
      .from("resident_current_state")
      .select("is_deceased")
      .eq("resident_id", id)
      .limit(1)
      .returns<{ is_deceased: boolean }[]>(),
    typeof adoptionUpdateId === "string"
      ? supabase
          .from("adoption_updates")
          .select("id, received_on")
          .eq("id", adoptionUpdateId)
          .eq("resident_id", id)
          .limit(1)
          .returns<{ id: string; received_on: string }[]>()
      : { data: null },
  ]);

  const residentRow = resident?.[0];
  if (residentError || !residentRow) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.residentNotFound }, { status: 404 });
  }

  // Photos stay open after death (0052): the upload lands in the archived
  // folder (drive_folder_id follows the move) and the archive's index and
  // summary are regenerated below so they list it.
  const isDeceased = state?.[0]?.is_deceased ?? false;

  // record_attachment refuses an update about another resident too; this
  // answers before anything is written to Drive.
  const updateRow = update?.[0];
  if (adoptionUpdateId && !updateRow) {
    const { t } = await getT();
    return NextResponse.json({ error: t.adoptionUpdates.errors.notFound }, { status: 404 });
  }

  const drive = getDriveClient();
  // sub_folder is the folder under the resident's own: a Photos category,
  // or for an adopter's photo the update's <YYYYMMDD> under Adoption
  // updates/ (the archive index rebuilds the path from it).
  const subFolder = updateRow
    ? dateToYyyymmdd(updateRow.received_on)
    : (category as PhotoCategory);
  let folders: Awaited<ReturnType<typeof ensureResidentPhotosFolder>>;
  try {
    folders = updateRow
      ? await ensureResidentAdoptionUpdateFolder(drive, residentRow, subFolder)
      : await ensureResidentPhotosFolder(drive, residentRow, subFolder, dateTaken);
  } catch (err) {
    // The shelter's Drive is DISCONNECTED (not never connected): hold the file with its folder, date and profile wish; the drain files it
    // UNAPPROVED (0346), so it reaches no public view. An adopter's photo (an update's own folder) is not held (#emhld t21).
    if (updateRow || !holdableUpload(err)) throw err;
    const { t } = await getT();
    const held = await holdRecordUpload(file, mimeType, {
      type: "resident_photo", id, date: dateTaken, note: null, folder: subFolder, profile: true, // as record_attachment() does live: the first photo becomes the profile one; the drain checks "still none" and skips Medical
    });
    if (held === "held" || held === "already") return NextResponse.json({ held: true }, { status: 202 });
    return NextResponse.json({ error: t.refusals[held === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
  }
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = folders;

  if (isNewResidentFolder) {
    await supabase
      .from("residents")
      .update({ drive_folder_id: residentFolderId })
      .eq("id", id);
  }

  const fileName = uploadFileName({
    type: updateRow ? "Adoption photo" : `${category} photo`,
    originalName: file.name,
    date: updateRow ? updateRow.received_on : dateTaken,
  });
  const driveFileId = await uploadImageToFolder(drive, uploadFolderId, {
    name: fileName,
    mimeType,
    content: file,
  });

  const { data: recordResult, error: recordError } = await supabase.rpc(
    "record_attachment",
    {
      p_owner_type: "resident",
      p_owner_id: id,
      p_drive_file_id: driveFileId,
      p_file_name: fileName,
      p_sub_folder: subFolder,
      p_date_taken: dateTaken,
      p_adoption_update_id: updateRow?.id ?? null,
    },
  );

  if (recordError) {
    // record_attachment raises keys since 0365; dbRefusal() words them in the reader's language.
    return NextResponse.json({ error: dbRefusal("residents.photos.record", recordError, (await getT()).t).error }, { status: 500 });
  }

  const row = (
    recordResult as { attachment: { id: string }; is_profile: boolean }[]
  )[0];
  await markUploadConnected();

  // Uploads are sequential (DeferredUploads), so this runs once per file;
  // acceptable for the handful of photos added after a death.
  const { t } = await getT();
  const archiveRefresh = isDeceased
    ? await refreshDeceasedArchiveIfNeeded(supabase, t, id)
    : null;

  return NextResponse.json({
    attachmentId: row.attachment.id,
    driveFileId,
    fileName,
    isProfile: row.is_profile,
    archiveWarning: archiveRefresh?.error
      ? t.residents.deceased.banner.archiveNotRefreshed
      : archiveRefresh?.photoMissing
        ? t.residents.deceased.banner.photoNotInPdf
        : undefined,
    thumbnailUrl: driveImageUrl(driveFileId),
  });
}

// A Drive failure answers in a sentence rather than a bare 500 (drive-errors.ts).
export const POST = withDriveErrors(handlePost);
