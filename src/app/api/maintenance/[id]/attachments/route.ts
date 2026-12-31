import { todayIso } from "@/lib/format";
import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import {
  getDriveClient,
  syncMaintenanceJobFolder,
  uploadImageToFolder,
} from "@/lib/google/drive";
import { driveImageUrl } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";
import type { MaintenancePhase } from "@/lib/maintenance/queries";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

type JobRow = {
  id: string;
  job_code: string;
  title: string;
  status: string;
  drive_folder_id: string | null;
  zones: { name: string } | null;
  enclosures: { name: string } | null;
};

/**
 * Attaches one file (a photo of the damage, a quote, a photo of the finished
 * work) to a maintenance job. `?phase=before|after` says which it is — the
 * file itself lands directly in the job's Drive folder either way (the
 * user's chosen layout keeps before and after together), and the phase is
 * recorded on the attachment row for the UI to group by.
 *
 * Same shape as the procedure attachment route: role gate, type/size
 * checks, then Drive, then the row. There's no deceased lock to worry
 * about here, so the attachment is inserted directly under RLS rather
 * than through record_attachment() — staff and volunteers both have write
 * policies on `attachments` (0001), which is the intended split: a
 * volunteer can't log a job but can add a photo to one.
 */
async function handlePost(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id: jobId } = await params;

  if (!can(await loadPermissions(), "maintenance.photos")) {
    const { t } = await getT();
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }

  const phaseParam = new URL(request.url).searchParams.get("phase");
  const phase: MaintenancePhase = phaseParam === "after" ? "after" : "before";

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

  const supabase = await createClient();
  const { data: jobs, error: jobError } = await supabase
    .from("maintenance")
    .select("id, job_code, title, status, drive_folder_id, zones(name), enclosures(name)")
    .eq("id", jobId)
    .limit(1)
    .returns<JobRow[]>();

  const job = jobs?.[0];
  if (jobError || !job) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.maintenanceJobNotFound }, { status: 404 });
  }

  const drive = getDriveClient();
  let folder: Awaited<ReturnType<typeof syncMaintenanceJobFolder>>;
  try {
    folder = await syncMaintenanceJobFolder(drive, {
      job_code: job.job_code,
      title: job.title,
      zone_name: job.zones?.name ?? "—",
      enclosure_name: job.enclosures?.name ?? null,
      drive_folder_id: job.drive_folder_id,
    });
  } catch (err) {
    // The shelter's Drive is DISCONNECTED (not never connected): keep the phase and hold the file; the drain attaches it (#emhld t20).
    if (!holdableUpload(err)) throw err;
    const { t } = await getT();
    const held = await holdRecordUpload(file, mimeType, { type: "maintenance_job", id: jobId, date: todayIso(), note: null, phase });
    if (held === "held" || held === "already") return NextResponse.json({ held: true, phase }, { status: 202 });
    return NextResponse.json({ error: t.refusals[held === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
  }
  const { folderId, isNew } = folder;

  if (isNew) {
    // Volunteers can't update `maintenance` (RLS), so a volunteer's first
    // upload to a job leaves the cache empty; the next staff write fills
    // it. Harmless: the folder is found by name on the next sync anyway.
    await supabase
      .from("maintenance")
      .update({ drive_folder_id: folderId })
      .eq("id", jobId);
  }

  const fileName = uploadFileName({ type: "Maintenance", originalName: file.name, date: todayIso() });
  const driveFileId = await uploadImageToFolder(drive, folderId, {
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
      owner_type: "maintenance",
      owner_id: jobId,
      drive_file_id: driveFileId,
      file_name: fileName,
      phase,
      uploaded_by: user?.id ?? null,
    })
    .select("id")
    .limit(1)
    .returns<{ id: string }[]>();

  const row = inserted?.[0];
  if (insertError || !row) {
    // The row is what makes the file reachable (the photo proxy only serves
    // known IDs), so a failed insert means an orphan in Drive — remove it
    // rather than leave it behind.
    try {
      await drive.deleteFile(driveFileId);
    } catch {
      // Best effort.
    }
    return NextResponse.json(
      { error: (await dbErrorTextOrNull("api.maintenance.id.attachments", insertError)) ?? (await getT()).t.uploads.errors.couldNotRecordFile },
      { status: 500 },
    );
  }

  await markUploadConnected();

  return NextResponse.json({
    attachmentId: row.id,
    driveFileId,
    fileName,
    mimeType,
    fileUrl: driveImageUrl(driveFileId),
    phase,
  });
}

// A Drive failure answers in a sentence rather than a bare 500 (drive-errors.ts).
export const POST = withDriveErrors(handlePost);
