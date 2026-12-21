import { todayIso } from "@/lib/format";
import { uploadFileName } from "@/lib/google/drive-names";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getT } from "@/lib/i18n/get-t";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { ftypBrand } from "@/lib/uploads/phone-video-kind";
import { VIDEO_MIME_TYPES, WEBSITE_IMAGE_MIME_TYPES } from "@/lib/uploads/limits";
import { makeThrottle } from "@/lib/platform/enquiry";
import {
  WEBSITE_UPDATE_MAX_FILES,
  WEBSITE_UPDATE_MAX_PHOTO_BYTES,
  WEBSITE_UPDATE_MAX_VIDEO_BYTES,
  WEBSITE_UPDATE_PHOTOS_PER_WINDOW,
  WEBSITE_UPDATE_PHOTO_WINDOW_MS,
  WEBSITE_UPDATE_SEND_WINDOW_MS,
} from "@/lib/website-updates/limits";
import { ensureWebsiteUpdatesFolder, getDriveClient, uploadImageToFolder } from "@/lib/google/drive";
import { withDriveErrors } from "@/lib/google/drive-errors";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";

/**
 * One photo for an anonymous website update (#adupd). The words are sent first and come back with the submission's id;
 * each photo is then posted here on its own, because a Server Action's whole body is capped at MAX_UPLOAD_BODY_BYTES
 * and three phone photos do not fit in one.
 *
 * WHAT STANDS IN FOR A SIGN-IN, AND WHAT THAT IS WORTH. There is no account here by design, so the only thing the
 * caller presents is the submission id the action just handed them: a version-4 UUID, which appears in no page, no
 * list, no public view and no mail, and which nothing but that one reply ever discloses. Guessing one is not feasible.
 * It is still a bearer credential, so it is bounded in four ways rather than trusted on its own:
 *   1. the submission must be younger than WEBSITE_UPDATE_PHOTO_WINDOW_MS, so the id stops working minutes later;
 *   2. it must still be waiting (state new or quarantined) -- nothing can be added to a submission staff have settled;
 *   3. it must belong to the shelter whose site this request came to;
 *   4. it must have room, and this caller must not have posted more than WEBSITE_UPDATE_PHOTOS_PER_WINDOW photos.
 * Everything it can do is add a photo to a row that is already waiting for a person to read it, in a Drive folder of
 * its own that nothing publishes. Nothing here can reach an animal's record: only the staff attach action does that.
 */
/** A video by its own bytes (an MP4 / MOV `ftyp` box), never by its name or posted type. HEIF and 3GP brands are not video here. */
async function sniffVideo(file: Blob): Promise<string | null> {
  const brand = ftypBrand(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!brand) return null;
  const type = brand === "qt  " ? "video/quicktime" : brand.startsWith("3g") || ["heic", "heix", "mif1", "msf1", "hevc", "heim", "heis"].includes(brand) ? null : "video/mp4";
  return type && VIDEO_MIME_TYPES.has(type) ? type : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const allow = makeThrottle(WEBSITE_UPDATE_PHOTOS_PER_WINDOW, WEBSITE_UPDATE_SEND_WINDOW_MS);

async function callerKey(): Promise<string> {
  const h = await headers();
  return (h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim().slice(0, 64);
}

async function handlePost(request: Request) {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;
  const { t } = await getT();
  const e = t.websiteUpdate.errors;

  if (!allow(await callerKey())) return NextResponse.json({ error: e.tooMany }, { status: 429 });

  const form = await request.formData();
  const submissionId = form.get("submissionId");
  const file = form.get("file");
  if (typeof submissionId !== "string" || !UUID.test(submissionId)) {
    return NextResponse.json({ error: e.fileNotTaken }, { status: 400 });
  }
  const shelterId = await actingShelterId();
  if (!shelterId) return NextResponse.json({ error: e.fileNotTaken }, { status: 400 });

  const admin = createAdminClient();
  const since = new Date(Date.now() - WEBSITE_UPDATE_PHOTO_WINDOW_MS).toISOString();
  const { data: subs } = await admin
    .from("adoption_update_submissions")
    .select("id, created_at")
    .eq("id", submissionId)
    .eq("shelter_id", shelterId)
    .in("state", ["new", "quarantined"])
    .gte("created_at", since)
    .limit(1)
    .returns<{ id: string; created_at: string }[]>();
  const submission = subs?.[0];
  if (!submission) return NextResponse.json({ error: e.fileNotTaken }, { status: 403 });

  const { count, error: countError } = await admin
    .from("adoption_update_submission_files")
    .select("id", { count: "exact", head: true })
    .eq("submission_id", submissionId);
  if (countError) return NextResponse.json({ error: e.fileNotTaken }, { status: 500 });
  if ((count ?? 0) >= WEBSITE_UPDATE_MAX_FILES) return NextResponse.json({ error: e.noRoom }, { status: 400 });

  if (!(file instanceof File)) return NextResponse.json({ error: t.uploads.errors.noFile }, { status: 400 });
  // The bytes decide, not the name or the posted type: checkFileSignature reads the file's own header. A photo is
  // tried first; a file that is not one may be a video, which has its own (larger) cap. Same throttle, same window.
  const mb = (n: number) => Math.round(n / 1048576);
  let isVideo = false;
  let mimeType = await checkFileSignature(file, WEBSITE_IMAGE_MIME_TYPES);
  if (!mimeType) {
    mimeType = await sniffVideo(file);
    isVideo = !!mimeType;
  }
  if (!mimeType) {
    return NextResponse.json(
      { error: t.uploads.notReadable(file.name, formatNames(new Set([...WEBSITE_IMAGE_MIME_TYPES, ...VIDEO_MIME_TYPES]))) },
      { status: 400 },
    );
  }
  if (isVideo ? file.size > WEBSITE_UPDATE_MAX_VIDEO_BYTES : file.size > WEBSITE_UPDATE_MAX_PHOTO_BYTES) {
    return NextResponse.json(
      {
        error: isVideo
          ? t.websiteUpdate.media.videoTooLarge(file.name, mb(WEBSITE_UPDATE_MAX_VIDEO_BYTES))
          : t.websiteUpdate.media.photoTooLarge(file.name, mb(WEBSITE_UPDATE_MAX_PHOTO_BYTES)),
      },
      { status: 400 },
    );
  }

  // Its own dated staging folder: nothing publishes it, and an abusive batch is one folder a person can empty.
  const drive = getDriveClient();
  const folderId = await ensureWebsiteUpdatesFolder(drive, submission.created_at.slice(0, 7));
  const fileName = uploadFileName({ type: isVideo ? "Website update video" : "Website update photo", originalName: file.name, date: todayIso() });
  const driveFileId = await uploadImageToFolder(drive, folderId, { name: fileName, mimeType, content: file });

  const { data: recorded, error } = await admin
    .from("adoption_update_submission_files")
    .insert({ shelter_id: shelterId, submission_id: submissionId, drive_file_id: driveFileId, file_name: fileName, mime_type: mimeType })
    .select("id")
    .single<{ id: string }>();
  if (error || !recorded) {
    console.error("website update photo: could not record the file", error?.code, error?.message);
    return NextResponse.json({ error: e.fileNotTaken }, { status: 500 });
  }
  return NextResponse.json({ fileId: recorded.id });
}

export const POST = withDriveErrors(handlePost);
