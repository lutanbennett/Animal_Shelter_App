import "server-only";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createAdminClient } from "@/lib/supabase/admin";
import { shelterRow } from "@/lib/shelter-settings";
import { shelterAddresses, type HostRow, type ShelterAddresses } from "./hosts";

export type ServingAddresses = ShelterAddresses & { shelterId: string; platformDomain: string; number: number | null };

/**
 * The serving shelter's recorded addresses (shelter_hosts, 0502; #hredr). A scanned tag is signed out and
 * shelter_hosts is the service role's alone (0382), so this is a service-role read keyed by actingShelterId().
 * Hostnames are public. Every failure is null: callers then use the address the request arrived on.
 */
export async function servingAddresses(forShelter?: string | null): Promise<ServingAddresses | null> {
  try {
    // The proxy passes the id from the request it holds; pages read it from the request scope.
    const shelterId = forShelter === undefined ? await actingShelterId() : forShelter;
    if (!shelterId) return null;
    const db = createAdminClient({ shelterId });
    const [shelter, hosts, domain] = await Promise.all([
      Promise.race([shelterRow(shelterId), new Promise<{ data: null; error: null }>((done) => setTimeout(() => done({ data: null, error: null }), 1500))]),
      db.from("shelter_hosts").select("host, is_primary, attach_to_worker, created_at").eq("shelter_id", shelterId).abortSignal(AbortSignal.timeout(1500)),
      db.rpc("platform_shelter_domain").abortSignal(AbortSignal.timeout(1500)),
    ]);
    const platformDomain = typeof domain.data === "string" ? domain.data : null;
    if (!shelter.data || !hosts.data || !platformDomain) return null;
    return { ...shelterAddresses(hosts.data as HostRow[], shelter.data.key as string, platformDomain), shelterId, platformDomain, number: typeof shelter.data.number === "number" ? shelter.data.number : null };
  } catch {
    return null;
  }
}
