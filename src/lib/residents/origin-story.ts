import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicTranslations } from "@/lib/translations/types";

/** The approved public origin story for one listed resident, or null (public_origin_stories, 0659). */
export async function loadPublicOriginStory(supabase: SupabaseClient, residentId: string) {
  const { data } = await supabase
    .from("public_origin_stories")
    .select("story, translations")
    .eq("resident_id", residentId)
    .maybeSingle<{ story: string; translations: PublicTranslations }>();
  return data;
}
