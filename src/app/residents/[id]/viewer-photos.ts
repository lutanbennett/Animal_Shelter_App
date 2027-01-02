"use server";
// write-requests: read-only -- loadViewerPhotos only selects the resident's attachments for the photo viewer and hands them back.

import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/permissions/require";
import { isMedicalFolder } from "@/lib/google/drive-client";
import { noteShownFiles } from "@/lib/photos/check-once";
import type { ViewerPhoto } from "@/components/PhotoViewer";

/**
 * The header photo's viewer, read when it is first opened (#pgown t4): the same attachments the Photos tab lists,
 * minus the Medical folder (isMedicalFolder, the rule the profile-photo and appeal code use). The same ask as the
 * resident page, and RLS on attachments as before. Null when the read fails.
 */
export async function loadViewerPhotos(residentId: string): Promise<ViewerPhoto[] | null> {
  await requirePermission("resident.record", "read");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attachments")
    .select("drive_file_id, file_name, sub_folder")
    .eq("owner_type", "resident")
    .eq("owner_id", residentId)
    .order("uploaded_at", { ascending: true })
    .returns<{ drive_file_id: string; file_name: string | null; sub_folder: string | null }[]>();
  if (error) return null;
  const shown = data.filter((p) => !isMedicalFolder(p.sub_folder));
  await noteShownFiles(supabase, shown.map((p) => p.drive_file_id)); // check once (#phstd t9)
  return shown.map((p) => ({ drive_file_id: p.drive_file_id, file_name: p.file_name }));
}
