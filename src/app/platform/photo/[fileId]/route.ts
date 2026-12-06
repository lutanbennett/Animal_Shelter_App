import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { servePhoto } from "@/lib/photos/serve-photo";

/**
 * The product site's own pictures, readable signed out while the shelter's public site is locked (#hrosb).
 * /api/photos/ is not a public path while the site is locked, on purpose: it also serves a shelter's residents. This route is
 * its own narrow doorway: it answers ONLY a file listed in public_platform_content (the product's pages' pictures), and 404s
 * every other id, so a resident's photo id gets nothing here. The bytes then come from the shared photo code, which asks
 * is_public_drive_file again and does the caching. /api/photos/ is unchanged.
 *
 * #pdsit: the bytes are read as the PLATFORM's Google account, not the shelter's being served and not the environment's. A host
 * with no shelter used to fall to the environment's identity (the old foundation account) and a shelter host used a token that
 * cannot read a file it did not create; neither is where the product site's pictures live now (the platform folder).
 */
export async function GET(request: NextRequest, ctx: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(fileId)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase.from("public_platform_content").select("page").eq("drive_file_id", fileId).limit(1);
  if (error || !data || data.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return servePhoto(request, fileId, "platform");
}
