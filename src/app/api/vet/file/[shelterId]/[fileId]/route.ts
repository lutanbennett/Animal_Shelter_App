import { NextRequest, NextResponse } from "next/server";
import { getT } from "@/lib/i18n/get-t";
import { createClient } from "@/lib/supabase/server";
import { driveFileAccess } from "@/lib/photos/drive-access";
import { servePhoto } from "@/lib/photos/serve-photo";
import { streamDriveVideo, videoNotFound } from "@/lib/google/stream-video";
import { isUuid } from "@/lib/tags/links";

/**
 * A patient's photo or file from a named shelter, for the vet's cross-shelter screen (#vtmod t5). The file is in that shelter's
 * own Drive, so the link carries the shelter. Who may see it is asked of the database as that shelter, with the login's own
 * session (the same check as /api/photos and /api/videos), so naming a shelter gets a login nothing it could not read there.
 * `?video=1` streams a video.
 */
const FILE_ID_PATTERN = /^[A-Za-z0-9_-]{10,100}$/;

export async function GET(request: NextRequest, { params }: { params: Promise<{ shelterId: string; fileId: string }> }) {
  const { shelterId, fileId } = await params;
  if (!isUuid(shelterId) || !FILE_ID_PATTERN.test(fileId)) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.invalidPhotoId }, { status: 400 });
  }
  const supabase = await createClient({ shelterId });
  const identity = `shelter:${shelterId}` as const;
  if (request.nextUrl.searchParams.get("video") === "1") {
    const found = await driveFileAccess(supabase, fileId);
    if (found.error || found.access === "none") return await videoNotFound();
    return streamDriveVideo(request, fileId, found.access === "public", identity);
  }
  return servePhoto(request, fileId, identity, supabase);
}
