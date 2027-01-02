import type { createClient } from "@/lib/supabase/server";
import { can, type Permissions } from "@/lib/permissions/can";
import { SECTION_READS } from "@/lib/residents/section-reads";
import type { TimelineItem } from "./types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * The kinds the Placement timeline draws (#rtmln t4), and the activity each is read under: the SAME activity its own
 * page asks. Placements are the housing history (SECTION_READS.housing); adoption updates their own section
 * (SECTION_READS["adoption-updates"]); the origin its page, /admin/origins/[id], which asks reference.origins at read.
 */
export const PLACEMENT_KIND_READS = {
  origin: "reference.origins",
  intake: SECTION_READS.housing,
  move: SECTION_READS.housing,
  hospital: SECTION_READS.housing,
  foster: SECTION_READS.housing,
  returned: SECTION_READS.housing,
  adoption: SECTION_READS.housing,
  deceased: SECTION_READS.housing,
  update: SECTION_READS["adoption-updates"],
} as const;

export type PlacementKind = keyof typeof PLACEMENT_KIND_READS;

/** placement_history.placement_type -> the kind it is drawn as. DeceasedInError (a withdrawn death) is not drawn. */
const TYPE_KIND: Record<string, PlacementKind> = {
  Intake: "intake",
  ChangeEnclosure: "move",
  SendToHospital: "hospital",
  ReturnFromHospital: "returned",
  ReturnToShelter: "returned",
  Foster: "foster",
  Adopt: "adoption",
  Deceased: "deceased",
};

export function readablePlacementKinds(perms: Permissions | null): Set<PlacementKind> {
  return new Set(
    (Object.keys(PLACEMENT_KIND_READS) as PlacementKind[]).filter((k) => can(perms, PLACEMENT_KIND_READS[k], "read")),
  );
}

/** Opens when the login may read the placement history; the origin alone does not open it. */
export function canOpenPlacementTimeline(perms: Permissions | null): boolean {
  return can(perms, SECTION_READS.housing, "read");
}

/**
 * An adoption update is drawn only once it is not waiting for staff: an update offered to the website
 * (share_publicly) whose words nobody has answered yet (text_approval null) is still in the review queue, so it stays
 * off until staff approve it (or keep it private). An update staff recorded as private never enters the queue.
 */
export function updateIsApproved(u: { share_publicly: boolean; text_approval: string | null }): boolean {
  return !u.share_publicly || u.text_approval !== null;
}

function when<T>(show: boolean, query: PromiseLike<{ data: T[] | null }>): PromiseLike<{ data: T[] | null }> {
  return show ? query : Promise.resolve({ data: [] });
}

/** Every placement, the origin and the approved adoption updates of one resident, newest first. */
export async function loadPlacementTimeline(
  supabase: Supabase,
  residentId: string,
  perms: Permissions,
): Promise<{ items: TimelineItem<PlacementKind>[] }> {
  const show = readablePlacementKinds(perms);
  const base = `/residents/${residentId}`;
  const housing = show.has("intake");

  const [placements, updates, resident] = await Promise.all([
    when(housing, supabase
      .from("placement_history")
      .select("id, placement_type, start_date, end_date, enclosure:enclosures!enclosure_id(name)")
      .eq("resident_id", residentId)
      .returns<{ id: string; placement_type: string; start_date: string | null; end_date: string | null; enclosure: { name: string } | null }[]>()),
    when(show.has("update"), supabase
      .from("adoption_updates")
      .select("id, received_on, note, share_publicly, text_approval")
      .eq("resident_id", residentId)
      .returns<{ id: string; received_on: string; note: string | null; share_publicly: boolean; text_approval: string | null }[]>()),
    when(show.has("origin"), supabase
      .from("residents")
      .select("intake_date, origin:group_origins(id, name)")
      .eq("id", residentId)
      .limit(1)
      .returns<{ intake_date: string | null; origin: { id: string; name: string } | null }[]>()),
  ]);

  const items: TimelineItem<PlacementKind>[] = [];
  for (const p of placements.data ?? []) {
    const kind = TYPE_KIND[p.placement_type];
    if (!kind || !p.start_date) continue;
    const date = p.start_date.slice(0, 10);
    if (kind === "hospital")
      items.push({ id: `pl-${p.id}`, kind, date, end: p.end_date?.slice(0, 10) ?? null, bar: true, label: "", href: `${base}/housing` });
    else items.push({ id: `pl-${p.id}`, kind, date, label: p.enclosure?.name ?? "", href: `${base}/housing` });
  }
  for (const u of updates.data ?? [])
    if (updateIsApproved(u))
      items.push({ id: `au-${u.id}`, kind: "update", date: u.received_on.slice(0, 10), label: (u.note ?? "").slice(0, 80), href: `${base}/adoption-updates/${u.id}` });

  // Where the animal came from: drawn on its intake date (the day it came from there), opening the origin's own page.
  const r = resident.data?.[0];
  const firstPlacement = (placements.data ?? []).map((p) => p.start_date?.slice(0, 10)).filter(Boolean).sort()[0];
  const originDate = r?.intake_date?.slice(0, 10) ?? firstPlacement;
  if (r?.origin && originDate)
    items.push({ id: `origin-${r.origin.id}`, kind: "origin", date: originDate, label: r.origin.name, href: `/admin/origins/${r.origin.id}` });

  items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.kind.localeCompare(b.kind)));
  return { items };
}
