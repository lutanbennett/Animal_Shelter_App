import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadSiteContent } from "@/lib/site/content";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { servePhoto } from "@/lib/photos/serve-photo";

/**
 * The logo of the shelter being served (#mlogo; docs/decisions/2026-12-10-shelter-logo-public-route.md), reachable signed out
 * while the website is locked or off, because the sign-in page and every mail carry it.
 *
 * It takes NO file id: the file is site_content.logo_drive_file_id of the shelter the host resolves to, so it can read that one
 * file and nothing else. /api/photos/ stays locked. The bytes come from servePhoto(), which still asks is_public_drive_file
 * (a site_content logo is on its list) before serving. `?v=<file id>` is only a cache key for the caller: a URL that carries the
 * current id may be kept for a day, one that does not is kept for five minutes, so a replaced logo shows soon.
 */
export async function GET(request: NextRequest) {
  const notFound = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  let fileId: string | null = null;
  try {
    if (!(await actingShelterId())) return notFound();
    fileId = (await loadSiteContent(await createClient()))?.logo_drive_file_id ?? null;
  } catch {
    return notFound();
  }
  if (!fileId) return notFound();
  const response = await servePhoto(request, fileId, "acting");
  if (response.ok && request.nextUrl.searchParams.get("v") !== fileId) {
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "public, max-age=300");
    return new NextResponse(response.body, { status: response.status, headers });
  }
  return response;
}
