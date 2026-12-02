import type { SupabaseClient } from "@supabase/supabase-js";
import type { ResidentCard } from "@/lib/residents/card";
import { enclosureCodeFrom, isUuid } from "@/lib/tags/links";

/**
 * public_enclosures (0079): what a visitor who scans an enclosure's QR code
 * may see (src/app/e/[id]/page.tsx) — the enclosure's name, its zone, and
 * everyone living there as their whole public_resident_cards row (0068), so
 * the card decides what is shown about each resident. No capacity, notes or
 * maintenance, and no Lifecycle pseudo-enclosures: the view has no row for
 * Hospital, Fostered and the rest, so they read exactly like an id that
 * never existed.
 */
export type PublicEnclosure = {
  id: string;
  name: string;
  name_th: string | null;
  zone_name: string;
  zone_name_th: string | null;
  /** Ordered by name; `[]` for an empty kennel. */
  residents: ResidentCard[];
};

export async function loadPublicEnclosure(
  supabase: SupabaseClient,
  id: string,
): Promise<PublicEnclosure | null> {
  // A short code ("E12") is unique per shelter, so it is looked up among this request's shelter only;
  // a uuid is global. Neither a code nor a uuid would be a Postgres cast error, not an empty result.
  const code = enclosureCodeFrom(id);
  if (!code && !isUuid(id)) return null;
  const query = supabase
    .from("public_enclosures")
    .select("id, name, name_th, zone_name, zone_name_th, residents");
  const { data } = await (code ? query.eq("short_code", code).eq("in_this_shelter", true) : query.eq("id", id))
    .limit(1)
    .returns<PublicEnclosure[]>();
  return data?.[0] ?? null;
}
