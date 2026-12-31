import type { Labels } from "@/lib/i18n/labels";
import type { SupabaseClient } from "@supabase/supabase-js";
import { enclosuresInShelterOrder, inShelterOrder } from "./order";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** The Lifecycle pseudo-zone holds status buckets, not physical enclosures. */
export const SYSTEM_ZONE = "Lifecycle";

/** `name` is the English key; `labels` holds the other languages (placeName()). */
export type ZoneOption = {
  id: string;
  name: string;
  labels: Labels;
  /** zones.colour (0162): the dot a picker shows once this zone is chosen. */
  colour: string | null;
};

export type EnclosureOption = {
  id: string;
  name: string;
  labels: Labels;
  zoneId: string;
  capacity: number | null;
  /** Residents currently placed here, per resident_who_and_where. */
  residentCount: number;
};

/**
 * Physical zones and enclosures for a zone → enclosure picker, with each
 * enclosure's current headcount so the picker can warn about capacity.
 * Lifecycle pseudo-enclosures (Hospital, Fostered, …) are excluded — they
 * are entered through their own placement types, never by "moving" there.
 *
 * Reads the picker views (0248), not the tables, so a login that may register or
 * move a resident gets its lists without holding facility.enclosures. The views
 * leave the Lifecycle zone out themselves.
 *
 * Counts are tallied from resident_who_and_where in the request (the view a login
 * holding only who-and-where can read; resident_list_view asks resident.record and
 * would count nobody for it), the same rows /enclosures counts (see docs/decisions.md, "Enclosure browser").
 *
 * Both lists come in the shelter's order (Settings → Zones and Enclosures,
 * src/lib/enclosures/order.ts): zones, then enclosures zone by zone.
 */
export async function loadEnclosureOptions(supabase: SupabaseClient) {
  const [zonesResult, enclosuresResult, residentsResult] = await Promise.all([
    supabase
      .from("picker_zones")
      .select("id, name, labels, sort_order, colour")
      .returns<(ZoneOption & { sort_order: number | null })[]>(),
    supabase
      .from("picker_enclosures")
      .select("id, name, labels, zone_id, capacity, sort_order")
      .returns<
        {
          id: string;
          name: string;
          labels: Labels;
          zone_id: string;
          capacity: number | null;
          sort_order: number | null;
        }[]
      >(),
    supabase
      .from("resident_who_and_where")
      .select("enclosure_id")
      .not("enclosure_id", "is", null)
      .returns<{ enclosure_id: string }[]>(),
  ]);

  const counts = new Map<string, number>();
  for (const row of residentsResult.data ?? []) {
    counts.set(row.enclosure_id, (counts.get(row.enclosure_id) ?? 0) + 1);
  }

  const ordered = inShelterOrder(zonesResult.data ?? []);
  const zones: ZoneOption[] = ordered.map(({ id, name, labels, colour }) => ({ id, name, labels, colour }));
  const enclosures: EnclosureOption[] = enclosuresInShelterOrder(enclosuresResult.data ?? [], ordered)
    .map((e) => ({
      id: e.id,
      name: e.name,
      labels: e.labels,
      zoneId: e.zone_id,
      capacity: e.capacity,
      residentCount: counts.get(e.id) ?? 0,
    }));

  return {
    zones,
    enclosures,
    error:
      await dbErrorTextOrNull("enclosures.options", zonesResult.error ?? enclosuresResult.error ?? residentsResult.error),
  };
}
