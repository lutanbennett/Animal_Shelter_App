import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicTranslations } from "@/lib/translations/types";
import type { PublicMediaItem } from "@/lib/adoption-updates/public-media";

/** The approved public origin story for one listed resident, or null (public_origin_stories, 0659). */
export async function loadPublicOriginStory(supabase: SupabaseClient, residentId: string) {
  const { data } = await supabase
    .from("public_origin_stories")
    .select("story, translations")
    .eq("resident_id", residentId)
    .maybeSingle<{ story: string; translations: PublicTranslations }>();
  return data;
}

/** The approved photos and videos of where one listed resident came from, oldest first (public_origin_media, 0674). */
export async function loadPublicOriginMedia(supabase: SupabaseClient, residentId: string): Promise<PublicMediaItem[]> {
  const { data } = await supabase
    .from("public_origin_media")
    .select("drive_file_id, media_kind")
    .eq("resident_id", residentId)
    .order("uploaded_at")
    .returns<{ drive_file_id: string; media_kind: string }[]>();
  return (data ?? []).map((m) => ({ fileId: m.drive_file_id, video: m.media_kind === "video" }));
}
