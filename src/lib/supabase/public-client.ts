import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { actingShelterId } from "./acting-shelter";
import { SHELTER_HEADER } from "./shelter-header";

/**
 * The signed-out (anon) client the public forms write with, stamped with the shelter the request is for.
 * Anon on purpose, never whoever's session the request carries, so a signed-in person gets exactly what a visitor gets.
 * The shelter rides in the x-shelter-id header: the column default (0390) and the per-shelter policies (0392) read only
 * that, and shelter_id has been NOT NULL since 0397, so a client without it is refused by the database (#pubfm).
 * Returns null when the request has no shelter: the caller refuses plainly, before storing anything, and never falls
 * back to a default shelter. Every public form must build its client here (scripts/check-public-forms-shelter.mjs).
 */
export async function createPublicFormClient(): Promise<SupabaseClient | null> {
  const shelterId = await actingShelterId();
  if (!shelterId) return null;
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { [SHELTER_HEADER]: shelterId } },
    },
  );
}
