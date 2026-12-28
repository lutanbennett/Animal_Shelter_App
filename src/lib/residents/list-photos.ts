import type { createClient } from "@/lib/supabase/server";

/**
 * The profile photo of each resident on one page of the list, by resident id; a resident without one is left out.
 * A file marked medical never counts (Lutan, 2026-12-28), even if it was set as the profile photo. A failed read
 * shows no photos rather than failing the list.
 */
export async function loadListPhotos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[],
): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data } = await supabase
    .from("residents")
    .select("id, profile_photo_drive_file_id")
    .in("id", ids)
    .not("profile_photo_drive_file_id", "is", null)
    .returns<{ id: string; profile_photo_drive_file_id: string }[]>();
  if (!data?.length) return {};
  const { data: medical } = await supabase
    .from("attachments")
    .select("drive_file_id")
    .eq("owner_type", "resident")
    .ilike("sub_folder", "medical")
    .in("drive_file_id", data.map((r) => r.profile_photo_drive_file_id))
    .returns<{ drive_file_id: string }[]>();
  const hidden = new Set((medical ?? []).map((a) => a.drive_file_id));
  return Object.fromEntries(
    data.filter((r) => !hidden.has(r.profile_photo_drive_file_id)).map((r) => [r.id, r.profile_photo_drive_file_id]),
  );
}
