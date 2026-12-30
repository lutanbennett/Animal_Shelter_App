import "server-only";
import { SYSTEM_ZONE } from "@/lib/enclosures/options";
import { todayIso } from "@/lib/format";
import { takeLead } from "@/lib/search/follow-up";
import { readResidentsWords, recordParams, residentsFilters } from "@/lib/residents/sentence-words";
import type { requirePermission } from "@/lib/permissions/require";

type Supabase = Awaited<ReturnType<typeof requirePermission>>["supabase"];
type Place = { id: string; name: string | null; labels: { name?: Record<string, string> } | null };

const words = (p: Place) => [p.name, ...Object.values(p.labels?.name ?? {})].filter((v): v is string => !!v);

/** #onebx t4: reads the sentence against this shelter's own zone and enclosure names, under the asker's cards. */
export async function readSentence(supabase: Supabase, sentence: string, follow = false) {
  const { text, led } = follow ? takeLead(sentence) : { text: sentence, led: false };
  const [zones, enclosures, vaccines, medications] = await Promise.all([
    supabase.from("zones").select("id, name, labels").returns<Place[]>(),
    supabase.from("enclosures").select("id, name, labels, zone_id").returns<(Place & { zone_id: string })[]>(),
    // Empty for a login whose cards do not open them: the name is then not understood, and the record word still says why.
    supabase.from("picker_immunization_types").select("id, name, labels").returns<Place[]>(),
    supabase.from("picker_medications").select("id, name, labels").returns<Place[]>(),
  ]);
  const error = zones.error ?? enclosures.error ?? vaccines.error ?? medications.error;
  if (error) throw new Error(`Residents list: could not read names: ${error.message}`);
  // The Lifecycle pseudo-zone and its enclosures are not places the list filters by (list-view.ts).
  const system = new Set(zones.data!.filter((z) => z.name === SYSTEM_ZONE).map((z) => z.id));
  const real = enclosures.data!.filter((e) => !system.has(e.zone_id));
  const read = readResidentsWords(text, {
    today: todayIso(),
    follow,
    led,
    named: [
      ...zones.data!.filter((z) => !system.has(z.id)).map((z) => ({ kind: "zone", id: z.id, names: words(z), word: true, part: ["zone", "โซน"] })),
      ...real.map((e) => ({ kind: "enclosure", id: e.id, names: words(e), word: true, part: ["enclosure", "คอก", "กรง"] })),
      ...vaccines.data!.map((v) => ({ kind: "vaxtype", id: v.id, names: words(v), word: true, part: ["shot", "vaccine", "vaccination", "jab", "booster", "วัคซีน"] })),
      ...medications.data!.map((m) => ({ kind: "med", id: m.id, names: words(m) })),
    ],
  });
  if (!read.sentence) return read;
  const zoneOf = new Map(real.map((e) => [e.id, e.zone_id]));
  return { ...read, filters: residentsFilters(read, zoneOf), records: recordParams(read), zoneOf };
}
