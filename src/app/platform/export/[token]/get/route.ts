import { NextResponse } from "next/server";
import { claimLinkFile, signExportFile } from "@/lib/shelter-export-store";

/** The one download of one file through a shelter's link (0495). The database decides; the file name is only compared. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const file = (await request.formData()).get("file");
  const path = typeof file === "string" ? await claimLinkFile(token, file) : null;
  const url = path ? await signExportFile(path) : null;
  // Refused: back to the page, which says what is left. Relative, because behind the Worker request.url is the Pi's own.
  return new NextResponse(null, { status: 303, headers: { Location: url ?? `/platform/export/${encodeURIComponent(token)}`, "Cache-Control": "no-store" } });
}
