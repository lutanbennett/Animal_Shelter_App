import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import {
  ensureResidentMedicalFolder,
  getDriveClient,
  uploadImageToFolder,
} from "@/lib/google/drive";
import { driveImageUrl } from "@/lib/google/drive-client";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

async function handlePost(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;

  const { id: bloodTestId } = await params;

  // The activity 0152 asks of this owner_type, in the attachments policies and record_attachment().
  // Asked here, before Drive is touched, so a refused upload cannot orphan a file. The clinic scope is
  // left to the database (sees_all_clinical(); the doctor has no cell rows yet, so is refused here as before).
  const perms = await loadPermissions();
  if (!can(perms, "medical.blood_tests")) {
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

  const supabase = await createClient();

  // Every role with SELECT on blood_tests (all four — see 0001's RLS) can
  // reach this lookup; the actual write gate is the medical.blood_tests check
  // above plus record_attachment()'s own role check below, both of which
  // intentionally allow staff/volunteers to attach files to a blood test
  // even though only doctor/admin can create the row itself (decisions.md:
  // volunteers may write "attachments/photos, any owner type").
  const { data: bloodTest, error: bloodTestError } = await supabase
    .from("blood_tests")
    .select("id, date, blood_test_types(name), residents(id, name, resident_code, drive_folder_id)")
    .eq("id", bloodTestId)
    .limit(1)
    .returns<
      {
        id: string;
        date: string;
        blood_test_types: { name: string } | null;
        residents: {
          id: string;
          name: string;
          resident_code: string;
          drive_folder_id: string | null;
        } | null;
      }[]
    >();

  const bloodTestRow = bloodTest?.[0];
  if (bloodTestError || !bloodTestRow || !bloodTestRow.residents) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.bloodTestNotFound }, { status: 404 });
  }

  const residentRow = bloodTestRow.residents;

  // A blood test report may be attached at any time, a deceased resident's included (0577, #nodoc t40).
  const drive = getDriveClient();
  let folders: Awaited<ReturnType<typeof ensureResidentMedicalFolder>>;
  try {
    folders = await ensureResidentMedicalFolder(drive, residentRow, bloodTestRow.date);
  } catch (err) {
    // The shelter's Drive is DISCONNECTED (not never connected): keep the record and hold the file; the drain attaches it (#emhld t18, t19).
    if (!holdableUpload(err)) throw err;
    const { t } = await getT();
    const held = await holdRecordUpload(file, mimeType, { type: "blood_test", id: bloodTestId, date: bloodTestRow.date, note: null });
    if (held === "held" || held === "already") return NextResponse.json({ held: true }, { status: 202 });
    return NextResponse.json({ error: t.refusals[held === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
  }
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = folders;

  if (isNewResidentFolder) {
    await supabase
      .from("residents")
      .update({ drive_folder_id: residentFolderId })
      .eq("id", residentRow.id);
  }

  const fileName = uploadFileName({ type: bloodTestRow.blood_test_types?.name ?? "Blood test", originalName: file.name, date: bloodTestRow.date });
  const driveFileId = await uploadImageToFolder(drive, uploadFolderId, {
    name: fileName,
    mimeType,
    content: file,
  });

  const { data: recordResult, error: recordError } = await supabase.rpc(
    "record_attachment",
    {
      p_owner_type: "blood_test",
      p_owner_id: bloodTestId,
      p_drive_file_id: driveFileId,
      p_file_name: fileName,
      p_date_taken: bloodTestRow.date,
    },
  );

  if (recordError) {
    // record_attachment raises keys since 0365; dbRefusal() words them in the reader's language.
    return NextResponse.json({ error: dbRefusal("bloodTests.attachments.record", recordError, (await getT()).t).error }, { status: 500 });
  }

  const row = (recordResult as { attachment: { id: string } }[])[0];
  await markUploadConnected();

  return NextResponse.json({
    attachmentId: row.attachment.id,
    driveFileId,
    fileName,
    mimeType,
    fileUrl: driveImageUrl(driveFileId),
  });
}

// A Drive failure answers in a sentence rather than a bare 500 (drive-errors.ts).
export const POST = withDriveErrors(handlePost);
