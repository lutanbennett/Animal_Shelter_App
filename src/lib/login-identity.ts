import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createClient } from "@/lib/supabase/server";
import { driveImageUrl } from "@/lib/google/drive-client";
import { readSiteContent } from "@/lib/site/content";
import { rememberedFor } from "@/lib/remembered";

/**
 * The logo's file id per shelter, kept for a minute: it is on every page (#hdrsq), changes about never, and is public
 * (/api/shelter-logo serves it signed out). Never put anything that depends on who is asking in here.
 */
const logoFileIds = rememberedFor<string | null>(60_000);

/** After a logo is saved or removed. This server instance only; any other catches up within the minute. */
export async function forgetLoginLogo(): Promise<void> {
  const id = await actingShelterId();
  if (id) logoFileIds.forget(id);
}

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
    const fileId = await logoFileIds.get(id, async () => {
      const read = await readSiteContent(await createClient());
      // Only an answer is kept: a failed or empty read is asked again next time.
      // A failed read draws the product mark on a shelter's own page, so it is logged: it once went untraceable (#mlogo).
      if (read.state === "failed") console.error(`login-logo: shelter ${id}: ${read.message}`);
      return read.state === "ok" ? { value: read.content.logo_drive_file_id } : null;
    });
    if (fileId) return { src: `/api/shelter-logo?v=${encodeURIComponent(fileId)}`, unoptimized: false };
  } catch (err) {
    // unreadable: the product's own
    console.error(`login-logo: shelter ${id}: ${(err as Error)?.message ?? err}`);
  }
  return product;
}
