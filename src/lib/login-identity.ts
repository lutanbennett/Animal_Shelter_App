import { actingShelterId } from "@/lib/supabase/acting-shelter";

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
  return id ? { src: "/lca-logo.jpg", unoptimized: false } : { src: "/cooper-jaidee-icon.svg", unoptimized: true };
}
