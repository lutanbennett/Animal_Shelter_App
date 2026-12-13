import { NextRequest, NextResponse } from "next/server";
import { getT } from "@/lib/i18n/get-t";
import { createClient } from "@/lib/supabase/server";
import { getDriveClient, getPlatformDriveClient, type DriveIdentity } from "@/lib/google/drive";
import { PHOTO_WIDTHS, type PhotoWidth } from "@/lib/google/drive-client";
import { readCachedPhoto, writeCachedPhoto } from "@/lib/photo-cache";
import { readMirroredFile, resizeMirrored } from "@/lib/mirror-read";

/**
 * Image proxy for Drive-backed photos. Fetches a file once via the
 * authenticated Drive API (files.get + alt=media) and caches the bytes, so
 * that N pageviews of a photo cost Drive at most one request per cache
 * lifetime instead of N direct hits to the public "anyone with the link"
 * endpoint — see docs/decisions.md for why that endpoint is unsafe under
 * bursty traffic (undocumented per-file abuse throttle, ~24h file-wide
 * blackout when tripped).
 *
 * Who may fetch what (docs/decisions.md, 2026-09-25, "The photo proxy asks
 * who is asking"):
 *  - A file the public site shows (`is_public_drive_file`, 0084) is served
 *    to anyone, and cached as public.
 *  - Any other file — blood-test and procedure attachments, a resident's
 *    non-profile photos, maintenance photos, unpublished project photos,
 *    Friend logos, medication label photos and memes — only to a caller whose own session can select the row
 *    that holds it (`canSeeInternalFile`), so RLS decides: signed out, an
 *    archived login and a role with no app access all see nothing, and a
 *    doctor is refused a maintenance photo as the maintenance pages refuse
 *    them. It is never cached anywhere: `private, no-store`.
 *  - Everything else is (await getT()).t.uploads.errors.photoNotFound, so a signed-out visitor can't
 *    tell an internal file from a made-up id.
 *
 * Caching is layered, and only ever holds public files:
 *  - Cloudflare's edge Cache API (`caches.default`) when running in a
 *    Workers-compatible runtime — the actual fix for the throttling risk,
 *    since it de-dupes concurrent/rapid requests at the edge before they
 *    ever reach Drive. Not available under plain `next dev`/Node hosting,
 *    so it's feature-detected rather than assumed. It is consulted before
 *    the database, which is safe only because nothing but a public file is
 *    ever put in it. The key is the file id under its own namespace, not the
 *    request URL: entries written before this rule (when internal files were
 *    cached too) are never matched again, and a query string can't be used
 *    to bypass the cache.
 *  - A `Cache-Control` header on every response, so browsers (and any
 *    CDN/proxy that respects it) also avoid re-requesting unchanged photos.
 *    This layer works everywhere, including local dev.
 *
 * Sizes (docs/decisions/2026-10-01-public-photo-sizing.md): `?w=` takes one of
 * PHOTO_WIDTHS and serves Drive's own rendition of that size instead of the
 * phone-camera original. Each size is its own edge-cache entry. On the Pi
 * (PHOTO_CACHE_DIR set) a public photo's sizes, and the original when it is
 * asked for without `?w=` (the shelter logo, #phorg), are also kept on disk,
 * read only after the database has said the file is still public. With no
 * rendition yet the original is served, briefly cached, and nothing is
 * written to disk.
 *
 * WebP: a sized request from a browser that sends `Accept: image/webp` is
 * served Drive's WebP rendition, roughly half the bytes. That is a different
 * body for the same URL, so it is a separate edge-cache key (`&fmt=webp`), a
 * separate disk file (`<width>.webp`) and the response says `Vary: Accept`.
 * Only `?w=` requests negotiate; the original and the deceased-resident
 * archive (which calls Drive directly, not this route) stay JPEG/PNG.
 *
 * No cache is invalidated when a photo is deleted or stops being public
 * (a resident hidden, a project unpublished) — the entry simply expires with
 * the TTL below, as any browser's copy does. Deleted photos are no longer
 * referenced by any URL in the app, so that is harmless.
 */

const FILE_ID_PATTERN = /^[A-Za-z0-9_-]{10,100}$/;
const CACHE_SECONDS = 60 * 60 * 24; // 24h — well under Drive's throttle window either way.
// Bump the version to orphan every entry the edge cache holds.
const EDGE_CACHE_NAMESPACE = "public-v3";
// An original served because Drive had no rendition yet: look again soon.
const FALLBACK_CACHE_SECONDS = 60 * 5;

function getEdgeCache(): Cache | null {
  const c = (globalThis as { caches?: CacheStorage }).caches;
  return c && "default" in c ? (c as unknown as { default: Cache }).default : null;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Whether the caller's session can read a row that holds this file: the
 * non-public half of is_known_drive_file (0076), asked as the caller rather
 * than as the definer, in one call (can_see_drive_file, 0193) where it used
 * to be seven selects. A new table that carries a Drive id is added to that
 * function, and nowhere here. site_content(_photos) are left out because
 * anyone may read them, so is_public_drive_file has already said yes to theirs.
 * Any error is "no", as it is for is_public_drive_file.
 */
async function canSeeInternalFile(supabase: Supabase, fileId: string) {
  const { data, error } = await supabase.rpc("can_see_drive_file", { p_drive_file_id: fileId });
  return !error && data === true;
}

/**
 * Only raster images and PDFs are shown in the browser; anything else Drive
 * reports (HTML, SVG, text) is downloaded instead, so an uploaded file can't
 * run as a page on our origin when its URL is opened directly.
 */
function safeToRenderInline(contentType: string) {
  const type = contentType.split(";")[0].trim().toLowerCase();
  return (type.startsWith("image/") && type !== "image/svg+xml") || type === "application/pdf";
}

async function notFound() {
  return NextResponse.json(
    { error: (await getT()).t.uploads.errors.photoNotFound },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * The whole photo route, called by /api/photos/[fileId] (identity "acting": the shelter being served, unchanged) and by
 * /platform/photo/[fileId] (identity "platform": the product site's own pictures, read as the platform's Google account, #pdsit).
 * Only the Drive read differs; every check above it is the same for both.
 */
export async function servePhoto(
  request: NextRequest,
  fileId: string,
  identity: DriveIdentity = "acting",
) {
  if (!FILE_ID_PATTERN.test(fileId)) {
    return NextResponse.json({ error: (await getT()).t.uploads.errors.invalidPhotoId }, { status: 400 });
  }

  const widthParam = request.nextUrl.searchParams.get("w");
  let width: PhotoWidth | null = null;
  if (widthParam !== null) {
    width = PHOTO_WIDTHS.find((w) => String(w) === widthParam) ?? null;
    if (!width) return NextResponse.json({ error: (await getT()).t.uploads.errors.invalidPhotoSize }, { status: 400 });
  }

  const webp = width !== null && (request.headers.get("accept") ?? "").toLowerCase().includes("image/webp");

  const cache = getEdgeCache();
  const cacheKey = new Request(
    new URL(
      `/api/photos/${fileId}?edge=${EDGE_CACHE_NAMESPACE}${width ? `&w=${width}` : ""}${webp ? "&fmt=webp" : ""}`,
      request.url,
    ),
    { method: "GET" },
  );

  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  const supabase = await createClient();
  const { data: isPublic, error: publicError } = await supabase.rpc(
    "is_public_drive_file",
    { p_drive_file_id: fileId },
  );
  if (publicError) return await notFound();

  const isPublicFile = isPublic === true;

  if (!isPublicFile) {
    if (!(await canSeeInternalFile(supabase, fileId))) {
      return await notFound();
    }
  }

  const publicHeaders = (seconds: number) =>
    `public, max-age=${seconds}, s-maxage=${seconds}, immutable`;

  // The disk copy, if this Pi has one. Only after the checks above, so a
  // photo that has stopped being public is not served from disk.
  if (isPublicFile) {
    const onDisk = await readCachedPhoto(fileId, width ?? "orig", webp);
    if (onDisk) {
      const response = new NextResponse(new Uint8Array(onDisk.body), {
        status: 200,
        headers: {
          "Content-Type": onDisk.contentType,
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": "inline",
          "Cache-Control": publicHeaders(CACHE_SECONDS),
          ...(width ? { Vary: "Accept" } : {}),
        },
      });
      if (cache) await cache.put(cacheKey, response.clone());
      return response;
    }
  }

  // A staff file on the Pi's Drive mirror (src/lib/mirror-read.ts). Reached only after the checks above, so
  // the database has already said this caller may see it; the headers are the same `private, no-store` the
  // Drive path sends. Any miss falls through to Drive below.
  if (!isPublicFile) {
    let mirrored = await readMirroredFile(fileId);
    if (mirrored && width) mirrored = await resizeMirrored(mirrored, width, webp);
    if (mirrored) {
      return new NextResponse(new Uint8Array(mirrored.body), {
        status: 200,
        headers: {
          "Content-Type": mirrored.contentType,
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": safeToRenderInline(mirrored.contentType) ? "inline" : "attachment",
          "Cache-Control": "private, no-store",
          ...(width ? { Vary: "Accept" } : {}),
        },
      });
    }
  }

  let contentType: string;
  let body: ArrayBuffer;
  let cacheSeconds = CACHE_SECONDS;
  try {
    const drive = identity === "platform" ? getPlatformDriveClient() : getDriveClient();
    // A failed or missing rendition is not a failed request: fall back to
    // the original, which is what every photo was before sizes existed.
    const rendition = width
      ? await drive.downloadThumbnail(fileId, width, { webp }).catch(() => null)
      : null;
    if (rendition && width) {
      ({ contentType, body } = rendition);
      if (isPublicFile) await writeCachedPhoto(fileId, width, contentType, body);
    } else {
      // A video with no thumbnail yet is never read into memory here: it plays from /api/videos/[fileId] (0229).
      const { mimeType } = await drive.getFile(fileId, "mimeType");
      if (mimeType?.startsWith("video/")) return await notFound();
      ({ contentType, body } = await drive.downloadFile(fileId));
      // An original standing in for a size not made yet is not stored: that size is looked for again soon.
      if (width) cacheSeconds = FALLBACK_CACHE_SECONDS;
      else if (isPublicFile) await writeCachedPhoto(fileId, "orig", contentType, body);
    }
  } catch (err) {
    // Said in the log, not to the visitor. For the platform identity this is how a missing BACKUP_GOOGLE_OAUTH_* value shows up (#pdsit).
    if (identity === "platform") console.error("Platform photo read failed (platform Google identity):", err instanceof Error ? err.message : err);
    // Drive itself may be unavailable (including, ironically, a throttled
    // file) — surface a clean error rather than caching a failure.
    return NextResponse.json({ error: (await getT()).t.uploads.errors.couldNotLoadPhoto }, { status: 502 });
  }

  const response = new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      // Drive decides the type; never let a browser second-guess it, and
      // never render a proxied file as a page on our origin.
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": safeToRenderInline(contentType) ? "inline" : "attachment",
      "Cache-Control": isPublicFile ? publicHeaders(cacheSeconds) : "private, no-store",
      ...(width ? { Vary: "Accept" } : {}),
    },
  });

  if (cache && isPublicFile) {
    await cache.put(cacheKey, response.clone());
  }

  return response;
}
