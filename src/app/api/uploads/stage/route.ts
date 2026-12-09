import { NextResponse } from "next/server";
import { getT } from "@/lib/i18n/get-t";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient, ensureUploadsFolder, uploadImageToFolder } from "@/lib/google/drive";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { readBillFile } from "@/lib/bills/upload";
import { mayUploadAnything } from "@/lib/uploads/document-types";

/**
 * The upload centre's step 1 (docs/decisions/2026-12-04-upload-centre-schema.md): the file is stored ONCE, in Uploads/<yyyy-mm> in
 * the shelter's own Drive, before the person says what it is. Nothing is recorded here and no type is implied: the sheet then writes
 * the document_uploads row with the type the person picks, and the type's own action files the file by reference.
 * NO MODEL MAY READ THIS COPY: it is in Google already (docs/decisions/2026-12-09-drive-ai-staging-order.md). Nothing reads it now;
 * before a model is switched on, the bytes must arrive on the Pi first and reach Drive only after the type is chosen.
 * Asked: that the login could file something (the per-type activity is asked again where the file is filed).
 */
async function handlePost(request: Request) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;
  const { t } = await getT();
  if (!mayUploadAnything(await loadPermissions())) {
    return NextResponse.json({ error: t.uploadCentre.errors.notAllowed }, { status: 403 });
  }
  const read = await readBillFile(request);
  if ("response" in read) return read.response;
  const { file, mimeType } = read;
  const drive = getDriveClient();
  const folderId = await ensureUploadsFolder(drive, new Date().toISOString().slice(0, 7));
  const driveFileId = await uploadImageToFolder(drive, folderId, { name: file.name, mimeType, content: file });
  return NextResponse.json({ driveFileId, fileName: file.name, mimeType });
}

export const POST = withDriveErrors(handlePost);
