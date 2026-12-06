import { NextRequest } from "next/server";
import { servePhoto } from "@/lib/photos/serve-photo";

/**
 * Image proxy for Drive-backed photos, read as the shelter being served. The whole route, with its rules for who may fetch what and
 * how it is cached, is in src/lib/photos/serve-photo.ts, because /platform/photo/[fileId] shares it and reads as the platform instead.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  return servePhoto(request, fileId, "acting");
}
