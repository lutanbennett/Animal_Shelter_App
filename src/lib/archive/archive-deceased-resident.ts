import { driveErrorMessage } from "@/lib/google/drive-errors";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { shelterNames } from "@/lib/shelter-settings";
import {
  type DriveClient,
  getDriveClient,
  moveResidentFolderToDeceasedArchive,
  upsertGeneratedFile, DriveApiError, DriveNotConnectedError } from "@/lib/google/drive";
import { loadResidentArchiveRecord } from "./resident-record";
import { dbRefusal } from "@/lib/db-refusal";
import { getSiteOrigin } from "@/lib/site-origin";
import {
  renderResidentSummaryPdf,
  summaryPdfFileName,
} from "./resident-summary-pdf";
import {
  RESIDENT_INDEX_FILE_NAME,
  renderResidentIndexHtml,
} from "./resident-index-html";

/** The address the export links back to; null outside a request (then the export carries no app links). */
async function archiveAppOrigin(): Promise<string | null> {
  try {
    return (await getSiteOrigin())?.origin ?? null;
  } catch {
    return null;
  }
}

/**
 * The Drive half of the deceased workflow, run after the Deceased placement
 * has been committed (requirements doc, Sections 5.1 and 7.2):
 *
 *   1. move Residents/<Name> (<ID>)/ to Residents/Deceased/<Name> (<ID>)/
 *   2. write the deceased summary PDF into that folder
 *   3. write index.html — the offline index — beside it
 *   4. record all three in the database
 *
 * Deliberately separate from recording the death itself. The database
 * transition is the source of truth and must not be held hostage by the
 * Drive API being slow or down; if this half fails the resident is still
 * correctly marked deceased, the archive is flagged incomplete, and the hub
 * offers a retry. Every step is written to be safe to run again: the folder
 * move no-ops once the folder is in the archive, and both files are
 * replaced in place rather than duplicated.
 */

export type ArchiveDeceasedResidentResult =
  | { ok: true; alreadyArchived: boolean; photoMissing: boolean }
  | { error: string };

/** Skip embedding a profile photo larger than this in the PDF. */
const MAX_EMBEDDED_PHOTO_BYTES = 4 * 1024 * 1024;

/** @react-pdf can only embed these. A HEIC original can't, so Drive's JPEG thumbnail is tried first. */
const EMBEDDABLE_IMAGE_TYPES = new Set(["image/jpeg", "image/png"]);

/**
 * Longer side, in pixels, of the Drive thumbnail put in the PDF. The photo
 * prints at 84pt (about 1.2in), so this is roughly 400dpi — sharp on paper,
 * and tens of kilobytes rather than a phone camera's several megabytes.
 */
const PDF_PHOTO_SIZE = 480;

function toBase64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = "";
  // Chunked so a large photo can't blow the argument limit of String.fromCharCode.
  const CHUNK = 0x8000;
  for (let i = 0; i < view.length; i += CHUNK) {
    binary += String.fromCharCode(...view.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/**
 * The profile photo as a data URI the PDF can embed, or null.
 *
 * A photo in the PDF makes it a record of the resident rather than a form,
 * but it is never worth failing the archive over, so every problem here
 * ends in null and the summary renders without it. Drive's JPEG thumbnail
 * is tried first: the original is often a HEIC or a multi-megabyte camera
 * JPEG, and taking only the original is why archives went out with no
 * photo. The original is the fallback, for a file Drive has not made a
 * thumbnail of yet. Why a photo was left out is logged, because a PDF with
 * no photo looks exactly like one whose resident never had one.
 */
async function loadProfilePhoto(
  drive: DriveClient,
  residentId: string,
  fileId: string,
): Promise<string | null> {
  const reasons: string[] = [];
  const attempts: [string, () => Promise<{ contentType: string; body: ArrayBuffer } | null>][] = [
    ["thumbnail", () => drive.downloadThumbnail(fileId, PDF_PHOTO_SIZE)],
    ["original", () => drive.downloadFile(fileId)],
  ];
  for (const [label, load] of attempts) {
    try {
      const photo = await load();
      if (!photo) {
        reasons.push(`${label}: none`);
        continue;
      }
      const type = photo.contentType.split(";")[0].trim();
      if (!EMBEDDABLE_IMAGE_TYPES.has(type)) {
        reasons.push(`${label}: ${type} can't be embedded`);
      } else if (photo.body.byteLength > MAX_EMBEDDED_PHOTO_BYTES) {
        reasons.push(`${label}: ${photo.body.byteLength} bytes is too large`);
      } else {
        return `data:${type};base64,${toBase64(photo.body)}`;
      }
    } catch (error) {
      // eslint-disable-next-line local/no-raw-error-message -- goes to console.warn below, never to a person
      reasons.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  console.warn(
    `archiveDeceasedResident(${residentId}): summary PDF has no photo — ${reasons.join("; ")}`,
  );
  return null;
}

export async function archiveDeceasedResident(
  supabase: SupabaseClient,
  t: Dictionary,
  residentId: string,
): Promise<ArchiveDeceasedResidentResult> {
  const residentResult = await supabase
    .from("residents")
    .select(
      "id, name, resident_code, drive_folder_id, profile_photo_drive_file_id, deceased_summary_drive_file_id, deceased_index_drive_file_id",
    )
    .eq("id", residentId)
    .limit(1)
    .returns<
      {
        id: string;
        name: string;
        resident_code: string;
        drive_folder_id: string | null;
        profile_photo_drive_file_id: string | null;
        deceased_summary_drive_file_id: string | null;
        deceased_index_drive_file_id: string | null;
      }[]
    >();

  if (residentResult.error) return { error: dbRefusal("deceased.archive.resident", residentResult.error, t).error };
  const resident = residentResult.data?.[0];
  if (!resident) return { error: t.residents.deceased.archiveErrors.residentNotFound };

  try {
    const record = await loadResidentArchiveRecord(supabase, residentId);
    const drive = getDriveClient();

    const { residentFolderId, alreadyArchived } =
      await moveResidentFolderToDeceasedArchive(drive, resident);

    const profilePhotoDataUri = resident.profile_photo_drive_file_id
      ? await loadProfilePhoto(drive, residentId, resident.profile_photo_drive_file_id)
      : null;

    const { displayName: shelterName } = await shelterNames();
    const pdfName = summaryPdfFileName(record);
    const pdfBytes = await renderResidentSummaryPdf(record, { profilePhotoDataUri, shelterName });
    const summaryFileId = await upsertGeneratedFile(drive, residentFolderId, {
      name: pdfName,
      mimeType: "application/pdf",
      content: pdfBytes,
      existingFileId: resident.deceased_summary_drive_file_id,
    });

    const html = renderResidentIndexHtml(record, { summaryPdfFileName: pdfName, appOrigin: await archiveAppOrigin(), shelterName });
    const indexFileId = await upsertGeneratedFile(drive, residentFolderId, {
      name: RESIDENT_INDEX_FILE_NAME,
      mimeType: "text/html",
      content: new TextEncoder().encode(html),
      existingFileId: resident.deceased_index_drive_file_id,
    });

    const { error } = await supabase.rpc("record_deceased_archive", {
      p_resident_id: residentId,
      p_drive_folder_id: residentFolderId,
      p_summary_drive_file_id: summaryFileId,
      p_index_drive_file_id: indexFileId,
    });
    // record_deceased_archive() asks placement.death. A refresh after a photo edit is run by logins without it, and when
    // the folder and both files are the ones already recorded there is nothing to write: the Drive copy is up to date,
    // so that one refusal is not a failure (#dclck t5). Anything new still needs the card.
    const nothingNew =
      residentFolderId === resident.drive_folder_id &&
      summaryFileId === resident.deceased_summary_drive_file_id &&
      indexFileId === resident.deceased_index_drive_file_id;
    if (error && !(nothingNew && error.message === "deceased.archive_not_allowed")) {
      return { error: dbRefusal("deceased.archive", error, t).error };
    }

    // A chosen profile photo that did not make it in is reported, not just
    // logged: the PDF is the lasting record, and no picture looks like no photo.
    const photoMissing = Boolean(resident.profile_photo_drive_file_id) && !profilePhotoDataUri;
    return { ok: true, alreadyArchived, photoMissing };
  } catch (error) {
    // The hub shows only the message; the stack goes to the Worker log so a
    // Drive or PDF failure can be traced with `wrangler tail` rather than a
    // redeploy.
    console.error(`archiveDeceasedResident(${residentId}) failed:`, error);
    return {
      error: await archiveFailureText(error, t.residents.deceased.archiveErrors.archiveFailed),
    };
  }
}

/** Drive's own translated words for a Drive failure; anything else may carry database or library text. */
async function archiveFailureText(error: unknown, fallback: string): Promise<string> {
  return error instanceof DriveNotConnectedError || error instanceof DriveApiError ? driveErrorMessage(error, fallback) : fallback;
}
