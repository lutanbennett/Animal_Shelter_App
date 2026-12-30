import "server-only";
import { SYSTEM_ZONE } from "@/lib/enclosures/options";
import { todayIso } from "@/lib/format";
import { readResidentsWords, residentsFilters } from "@/lib/residents/sentence-words";
import type { requirePermission } from "@/lib/permissions/require";

type Supabase = Awaited<ReturnType<typeof requirePermission>>["supabase"];
type Place = { id: string; name: string | null; labels: { name?: Record<string, string> } | null };

const words = (p: Place) => [p.name, ...Object.values(p.labels?.name ?? {})].filter((v): v is string => !!v);

/** #onebx t4: reads the sentence against this shelter's own zone and enclosure names, under the asker's cards. */
export async function readSentence(supabase: Supabase, text: string) {
  const [zones, enclosures] = await Promise.all([
    supabase.from("zones").select("id, name, labels").returns<Place[]>(),
    supabase.from("enclosures").select("id, name, labels, zone_id").returns<(Place & { zone_id: string })[]>(),
  ]);
  const error = zones.error ?? enclosures.error;
  if (error) throw new Error(`Residents list: could not read places: ${error.message}`);
  // The Lifecycle pseudo-zone and its enclosures are not places the list filters by (list-view.ts).
  const system = new Set(zones.data!.filter((z) => z.name === SYSTEM_ZONE).map((z) => z.id));
  const real = enclosures.data!.filter((e) => !system.has(e.zone_id));
  const read = readResidentsWords(text, {
    today: todayIso(),
    named: [
      ...zones.data!.filter((z) => !system.has(z.id)).map((z) => ({ kind: "zone", id: z.id, names: words(z), word: true, part: ["zone", "โซน"] })),
      ...real.map((e) => ({ kind: "enclosure", id: e.id, names: words(e), word: true, part: ["enclosure", "คอก", "กรง"] })),
    ],
  });
  if (!read.sentence) return read;
  return { ...read, filters: residentsFilters(read, new Map(real.map((e) => [e.id, e.zone_id]))) };
}
