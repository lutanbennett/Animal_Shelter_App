import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signExportFile } from "@/lib/shelter-export-store";

/**
 * The product administrator's own download of a shelter's export (0495). Not a public path, and the database function asks
 * is_product_admin() at the second step with this visitor's own session; a shelter login, its Admin included, is refused.
 */
export async function GET(request: Request, { params }: { params: Promise<{ request: string }> }) {
  const { request: id } = await params;
  const file = new URL(request.url).searchParams.get("f") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("product_admin_shelter_export_file", { p_request: id, p_file: file });
  const url = !error && typeof data === "string" ? await signExportFile(data) : null;
  if (!url) return new NextResponse("Not available.", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new NextResponse(null, { status: 303, headers: { Location: url, "Cache-Control": "no-store" } });
}
