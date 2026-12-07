import { actingShelterId } from "@/lib/supabase/acting-shelter";

/**
 * Which shelter this address serves, for the tag forwarding check (src/lib/tags/hosts.ts, servesShelter; #hredr).
 * Public: it answers with the id the Worker already derived from the host, and nothing else.
 */
export async function GET() {
  return Response.json({ shelter: await actingShelterId() }, { headers: { "cache-control": "no-store" } });
}
