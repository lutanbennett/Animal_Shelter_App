import "server-only";
import { allRows } from "@/lib/bills/export";
import { applyFlatFilter, type FlatFilter } from "@/lib/files/flat-filter";
import type { Named } from "@/lib/search/sentence";
import type { requirePermission } from "@/lib/permissions/require";

/** #fchat t3. Every query here runs as the asker: a login with no card for animals or zones reads none. */
type Supabase = Awaited<ReturnType<typeof requirePermission>>["supabase"];

const words = (...values: (string | null)[]) => values.filter((v): v is string => !!v);

/** The zone and animal names a sentence is read against. */
export async function fileNames(supabase: Supabase): Promise<Named[]> {
  const [zones, residents] = await Promise.all([
    allRows<{ id: string; name: string | null; labels: { name?: Record<string, string> } | null }>((from, to) => supabase.from("zones").select("id, name, labels").order("id").range(from, to)),
    allRows<{ id: string; name: string | null; thai_name: string | null }>((from, to) => supabase.from("residents").select("id, name, thai_name").order("id").range(from, to)),
  ]);
  return [
    ...zones.map((z) => ({ kind: "zone", id: z.id, names: words(z.name, ...Object.values(z.labels?.name ?? {})), part: ["zone", "โซน"] })),
    ...residents.map((r) => ({ kind: "animal", id: r.id, names: words(r.name, r.thai_name) })),
  ];
}

const CHUNK = 100;

/**
 * Zone, animal and profile picture are facts about residents, not columns of file_index: the ids are looked up first
 * and asked for in chunks, so no address carries hundreds of them. Returns the ids of one page and the total.
 */
export async function residentMatches(supabase: Supabase, filter: FlatFilter, from: number, size: number): Promise<{ ids: string[]; total: number }> {
  let residents = await allRows<{ id: string; profile_photo_drive_file_id: string | null }>((a, b) => {
    let q = supabase.from("residents").select("id, profile_photo_drive_file_id");
    if (filter.animal) q = q.eq("id", filter.animal);
    return q.order("id").range(a, b);
  });
  // Where an animal is now is on the current-state view, not the resident's own row.
  if (filter.zone) {
    const there = await allRows<{ resident_id: string }>((a, b) =>
      supabase.from("resident_current_state").select("resident_id").eq("current_zone_id", filter.zone).order("resident_id").range(a, b),
    );
    const ids = new Set(there.map((r) => r.resident_id));
    residents = residents.filter((r) => ids.has(r.id));
  }
  const column = filter.profile ? "drive_file_id" : "group_id";
  const values = filter.profile ? words(...residents.map((r) => r.profile_photo_drive_file_id)) : residents.map((r) => r.id);
  const found: { id: string; uploaded_at: string }[] = [];
  for (let i = 0; i < values.length; i += CHUNK) {
    const chunk = values.slice(i, i + CHUNK);
    found.push(
      ...(await allRows<{ id: string; uploaded_at: string }>((a, b) =>
        applyFlatFilter(supabase.from("file_index").select("id, uploaded_at").in(column, chunk), filter).order("id").range(a, b),
      )),
    );
  }
  found.sort((x, y) => y.uploaded_at.localeCompare(x.uploaded_at) || x.id.localeCompare(y.id));
  return { ids: found.slice(from, from + size).map((f) => f.id), total: found.length };
}
