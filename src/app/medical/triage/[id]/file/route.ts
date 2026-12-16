import { createClient } from "@/lib/supabase/server";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";
import { getDriveClient } from "@/lib/google/drive";

/** The waiting document itself. It has no attachments row yet, so the photo proxy cannot serve it: this reads the queue row under RLS. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!can(await loadPermissions(), "medical.triage")) return new Response("Not found.", { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase.from("medical_inbox").select("drive_file_id, mime_type").eq("id", id).returns<{ drive_file_id: string; mime_type: string | null }[]>();
  const row = data?.[0];
  if (!row) return new Response("Not found.", { status: 404 });
  const file = await getDriveClient().streamFile(row.drive_file_id, null);
  return new Response(file.body, {
    headers: { "content-type": row.mime_type ?? "application/octet-stream", "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
  });
}
