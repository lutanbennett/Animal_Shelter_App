import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createClient } from "@/lib/supabase/server";
import { driveImageUrl } from "@/lib/google/drive-client";
import { loadSiteContent } from "@/lib/site/content";

/**
 * The mark beside the sign-in heading. A request for a shelter shows the shelter's logo; a request naming no shelter
 * (the product host) shows the product's own, so CooperJaidee's sign-in never wears a customer's (#cjlgn).
 */
export async function loginLogo(): Promise<{ src: string; unoptimized: boolean }> {
  let id: string | null = null;
  try {
    id = await actingShelterId();
  } catch {
    // no request scope: the product's own
  }
  const product = { src: "/cooper-jaidee-icon.svg", unoptimized: true };
  if (!id) return product;
  // A shelter: its own logo (site_content.logo_drive_file_id), else the product mark — never another shelter's (#lcalg).
  try {
    const content = await loadSiteContent(await createClient());
    if (content?.logo_drive_file_id) return { src: `/api/shelter-logo?v=${encodeURIComponent(content.logo_drive_file_id)}`, unoptimized: false };
  } catch {
    // unreadable: the product's own
  }
  return product;
}
