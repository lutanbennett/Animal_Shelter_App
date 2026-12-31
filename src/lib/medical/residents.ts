import type { createClient } from "@/lib/supabase/server";
import { allRowsResult } from "@/lib/bills/export";
import { labelIn, type Labels, labelsAs } from "@/lib/i18n/labels";
import { loadPlaceOrder, natural } from "@/lib/enclosures/order";
import { residentPlace } from "@/lib/residents/place";
import { isUuid, residentCodeFrom } from "@/lib/tags/links";

import { can } from "@/lib/permissions/can";
import type { Permissions } from "@/lib/permissions/can";
import { dbErrorText } from "@/lib/db-error-text";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Why a resident list is empty, so a screen never claims the shelter has no animals when the truth is that the login's
 * cards cannot see them: null when there are residents, "none" when a card lets this login read who residents are and
 * there are none (or the read worked and found nobody), "cannot" when no card does or the read failed.
 * One definition for the meme screens and /photos/add (docs/decisions/2026-11-08-photos-add-messages.md).
 */
export function residentsEmptyKind(
  perms: Permissions | null | undefined,
  count: number,
  error: string | null,
): "none" | "cannot" | null {
  if (count > 0) return null;
  const sees = can(perms, "resident.who_and_where", "read") || can(perms, "resident.record", "read");
  return sees && !error ? "none" : "cannot";
}

/** A row of `resident_who_and_where` (0134): who a resident is and where it lives, nothing more. */
type WhoRow = {
  id: string;
  resident_code: string | null;
  name: string;
  thai_name: string | null;
  profile_photo_drive_file_id: string | null;
  current_status: string | null;
  enclosure_id: string | null;
  enclosure_name: string | null;
  labels: Labels;
  zone_name: string | null;
  zone_colour: string | null;
};

export type PickableResident = {
  id: string;
  code: string | null;
  name: string;
  thaiName: string | null;
  photoFileId: string | null;
  status: string | null;
  enclosure: { name: string; labels: Labels } | null;
  zone: { name: string; labels: Labels; colour: string | null } | null;
};

const COLUMNS =
  "id, resident_code, name, thai_name, profile_photo_drive_file_id, current_status, enclosure_id, enclosure_name, labels, zone_name, zone_colour";

function shape(row: WhoRow): PickableResident {
  return {
    id: row.id,
    code: row.resident_code,
    name: row.name,
    thaiName: row.thai_name,
    photoFileId: row.profile_photo_drive_file_id,
    status: row.current_status,
    enclosure: row.enclosure_name ? { name: row.enclosure_name, labels: labelsAs(row.labels, "enclosure_name") } : null,
    zone: row.zone_name ? { name: row.zone_name, labels: labelsAs(row.labels, "zone_name"), colour: row.zone_colour } : null,
  };
}

/**
 * Residents a picker offers, read through `resident_who_and_where` and never `residents`: the
 * Head of Medical borrows the volunteer's rights and cannot open a resident's record, only who
 * and where (0134; docs/decisions/2026-10-04-medical-jobs-schema.md). Deceased and Adopted are
 * not offered: there is nothing to weigh or photograph for them here.
 */
export async function loadPickableResidents(
  supabase: Supabase,
  opts: { includeInactive?: boolean } = {},
): Promise<{ residents: PickableResident[]; error: string | null }> {
  const [{ data, error }, order] = await Promise.all([
    allRowsResult<WhoRow>((from, to) =>
      supabase.from("resident_who_and_where").select(COLUMNS).order("id").range(from, to),
    ),
    loadPlaceOrder(supabase),
  ]);
  if (error) return { residents: [], error: await dbErrorText("medical.residents", error) };
  const rows = data && data.length > 0 ? data : await loadWhoRowsDirect(supabase);
  // Zones and enclosures in the shelter's order (Settings → Zones and Enclosures), no place last.
  const residents = [...rows]
    .filter((r) => opts.includeInactive || (r.current_status !== "Deceased" && r.current_status !== "Adopted"))
    .sort(
      (a, b) =>
        order.compareZones(a.zone_name, b.zone_name) ||
        order.compareEnclosures(
          { id: a.enclosure_id, name: a.enclosure_name },
          { id: b.enclosure_id, name: b.enclosure_name },
        ) ||
        natural.compare(a.name, b.name),
    )
    .map(shape);
  return { residents, error: null };
}

/**
 * `resident_who_and_where` returns every resident to any login holding a card that works with residents
 * (private.works_with_residents(), 0263/0265), Admin included. This direct read is a fallback for a login that
 * gets the view empty; one that can read neither gets nothing.
 */
async function loadWhoRowsDirect(supabase: Supabase): Promise<WhoRow[]> {
  const [res, state, enc, zones] = await Promise.all([
    allRowsResult<{ id: string; resident_code: string | null; name: string; thai_name: string | null; profile_photo_drive_file_id: string | null }>((from, to) =>
      supabase
        .from("residents")
        .select("id, resident_code, name, thai_name, profile_photo_drive_file_id")
        .order("id")
        .range(from, to),
    ),
    allRowsResult<{ resident_id: string; current_status: string | null; current_enclosure_id: string | null }>((from, to) =>
      supabase
        .from("resident_current_state")
        .select("resident_id, current_status, current_enclosure_id")
        .order("resident_id")
        .range(from, to),
    ),
    supabase
      .from("enclosures")
      .select("id, name, labels, zone_id")
      .returns<{ id: string; name: string; labels: Labels; zone_id: string | null }[]>(),
    supabase
      .from("zones")
      .select("id, name, labels, colour")
      .returns<{ id: string; name: string; labels: Labels; colour: string | null }[]>(),
  ]);
  const stateOf = new Map((state.data ?? []).map((x) => [x.resident_id, x]));
  const encOf = new Map((enc.data ?? []).map((x) => [x.id, x]));
  const zoneOf = new Map((zones.data ?? []).map((x) => [x.id, x]));
  return (res.data ?? []).map((x) => {
    const st = stateOf.get(x.id);
    const e = st?.current_enclosure_id ? encOf.get(st.current_enclosure_id) : undefined;
    const z = e?.zone_id ? zoneOf.get(e.zone_id) : undefined;
    return {
      id: x.id,
      resident_code: x.resident_code,
      name: x.name,
      thai_name: x.thai_name,
      profile_photo_drive_file_id: x.profile_photo_drive_file_id,
      current_status: st?.current_status ?? null,
      enclosure_id: e?.id ?? null,
      enclosure_name: e?.name ?? null,
      zone_name: z?.name ?? null,
      labels: { enclosure_name: e?.labels?.name, zone_name: z?.labels?.name },
      zone_colour: z?.colour ?? null,
    };
  });
}

/** One resident by id, or null when the picker would not have offered it (or the id is wrong). */
export async function loadOneResident(
  supabase: Supabase,
  id: string,
): Promise<{ resident: PickableResident | null; error: string | null }> {
  const { data, error } = await supabase
    .from("resident_who_and_where")
    .select(COLUMNS)
    .eq("id", id)
    .limit(1)
    .returns<WhoRow[]>();
  if (error) return { resident: null, error: await dbErrorText("medical.residents", error) };
  return { resident: data?.[0] ? shape(data[0]) : null, error: null };
}

/** Search filter for the picker: name in either language, R-code or enclosure, ignoring case. */
export function matchesQuery(r: PickableResident, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  // A whole code, a UUID or a pasted card link picks exactly one resident, never a near one. A half-typed
  // code ("R-00") stays a plain substring search, so the live field does not go blank mid-typing.
  const code = residentCodeFrom(needle);
  if (code && (isUuid(code) || needle.includes("/r/") || /\d{4,}$/.test(needle))) {
    return isUuid(code) ? r.id.toLowerCase() === code : (r.code ?? "").toLowerCase() === code.toLowerCase();
  }
  return [r.name, r.thaiName, r.code, r.enclosure?.name, labelIn(r.enclosure?.labels, "name", "th")].some((v) =>
    (v ?? "").toLowerCase().includes(needle),
  );
}

export type PickerZone = {
  /** `zone` names a real zone, `nowhere` is no enclosure on record, `offSite` is away from the shelter. */
  kind: "zone" | "nowhere" | "offSite";
  zone: { name: string; labels: Labels; colour: string | null } | null;
  enclosures: { enclosure: { name: string; labels: Labels } | null; residents: PickableResident[] }[];
};

/**
 * Zone, then enclosure; residents with no enclosure on record go last in a group of their own.
 *
 * Anyone off site — in hospital, with a foster carer, or in an external zone (`residentPlace`) —
 * goes after all of those, in one group of their own, keeping their place as a sub-heading inside
 * it. A keeper walking the site will not find them, so they do not belong among the enclosures
 * being walked, and someone weighing the residents in front of her should not be scrolling past
 * them (docs/decisions/2026-10-16-weigh-these-first.md).
 */
export function groupByPlace(residents: PickableResident[]): PickerZone[] {
  const away = residents.filter((r) => residentPlace(r.status) === "external");
  const here = residents.filter((r) => residentPlace(r.status) !== "external");
  const zones = groupHereByPlace(here);
  if (away.length > 0) {
    zones.push({
      kind: "offSite",
      zone: null,
      enclosures: groupHereByPlace(away).flatMap((z) => z.enclosures),
    });
  }
  return zones;
}

function groupHereByPlace(residents: PickableResident[]): PickerZone[] {
  const zones: PickerZone[] = [];
  for (const r of residents) {
    let zone = zones.find((z) => (z.zone?.name ?? null) === (r.zone?.name ?? null));
    if (!zone) {
      zone = { kind: r.zone ? "zone" : "nowhere", zone: r.zone, enclosures: [] };
      zones.push(zone);
    }
    let enclosure = zone.enclosures.find((e) => (e.enclosure?.name ?? null) === (r.enclosure?.name ?? null));
    if (!enclosure) {
      enclosure = { enclosure: r.enclosure, residents: [] };
      zone.enclosures.push(enclosure);
    }
    enclosure.residents.push(r);
  }
  return zones;
}
