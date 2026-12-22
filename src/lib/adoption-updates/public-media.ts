import type { SupabaseClient } from "@supabase/supabase-js";
import { loadPublicStoriesFor } from "@/lib/adoption-updates/public";

/** One photo or video on a public media sub-page. */
export type PublicMediaItem = { fileId: string; video: boolean };

/**
 * The media behind a public animal's "all photos and videos" link (/adopt/media/<resident id>).
 * It reads only what the parent pages already read: public_resident_photos (approved photos) and
 * public_adoption_updates (approved update photos and videos), plus the animal's name from
 * public_resident_cards. Nothing new is readable signed out. The list is plain data so the origin story
 * (#ostry) can hand the same component its own list later.
 */
export async function loadPublicMedia(
  supabase: SupabaseClient,
  residentId: string,
): Promise<{ name: string; species: string | null; items: PublicMediaItem[] } | null> {
  const { data: card } = await supabase
    .from("public_resident_cards")
    .select("name, species, profile_photo_drive_file_id")
    .eq("id", residentId)
    .maybeSingle<{ name: string; species: string | null; profile_photo_drive_file_id: string | null }>();
  if (!card) return null;
  const [{ data: photos }, stories] = await Promise.all([
    supabase
      .from("public_resident_photos")
      .select("drive_file_id")
      .eq("resident_id", residentId)
      .order("uploaded_at")
      .returns<{ drive_file_id: string }[]>(),
    loadPublicStoriesFor(supabase, residentId),
  ]);
  const ids = [
    card.profile_photo_drive_file_id,
    ...(photos ?? []).map((p) => p.drive_file_id),
    ...stories.flatMap((s) => s.photoIds),
  ].filter((id, i, all): id is string => Boolean(id) && all.indexOf(id) === i);
  const videos = new Set(stories.flatMap((s) => s.videoIds));
  return { name: card.name, species: card.species, items: ids.map((fileId) => ({ fileId, video: videos.has(fileId) })) };
}
