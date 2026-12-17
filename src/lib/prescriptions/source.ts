import type { createClient } from "@/lib/supabase/server";

export type ReportSource = { id: string; visitId: string; driveFileId: string; fileName: string | null };

/**
 * A doctor's report on a visit of THIS resident, read through the user's own session (so another shelter's row
 * is not there to find). Null for anything else: the database does not check the link (0559).
 */
export async function loadReportSource(
  supabase: Awaited<ReturnType<typeof createClient>>,
  attachmentId: string,
  residentId: string,
): Promise<ReportSource | null> {
  if (!/^[0-9a-f-]{36}$/i.test(attachmentId)) return null;
  const { data: file } = await supabase
    .from("attachments")
    .select("id, owner_id, drive_file_id, file_name")
    .eq("id", attachmentId)
    .eq("owner_type", "clinic_visit")
    .eq("purpose", "report")
    .maybeSingle<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }>();
  if (!file) return null;
  const { data: visit } = await supabase
    .from("clinic_visits")
    .select("id")
    .eq("id", file.owner_id)
    .eq("resident_id", residentId)
    .maybeSingle<{ id: string }>();
  return visit ? { id: file.id, visitId: visit.id, driveFileId: file.drive_file_id, fileName: file.file_name } : null;
}
