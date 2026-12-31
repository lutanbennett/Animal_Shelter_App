import "server-only";
import { labelIn, type Labels } from "@/lib/i18n/labels";
import type { createClient } from "@/lib/supabase/server";
import { residentCodeTerm } from "@/lib/residents/code-search";
import { SYSTEM_ZONE } from "@/lib/enclosures/options";
import { byShelterOrder, enclosuresInShelterOrder } from "@/lib/enclosures/order";
import { OFFSITE, parseZoneIds, readZonePick, zoneIdsOf } from "@/lib/enclosures/place";
import { DECEASED, NOT_DECEASED, UNASSIGNED } from "@/lib/residents/status";
import { DB_ORDER, parseSort, sortByPlace } from "@/lib/residents/sort";
import { PAGE_SIZE, readAllRows } from "@/lib/residents/paging";
import { loadRecordFilters, type RecordMatch } from "@/lib/residents/record-filters";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * The status chips beside Show all (Lutan, 2026-10-08): residents who are in no enclosure, one
 * status at a time. Each is `current_status` exactly (src/lib/residents/place.ts), in this order.
 */
export const STATUS_CHIPS = ["Adopted", "Fostered", "Hospitalised", "Deceased"] as const;
export type StatusChip = (typeof STATUS_CHIPS)[number];

/** `?status=fostered` → "Fostered". `?adopted=1`, the Adopted chip's link before there were three, still works. */
export function parseStatusChip(params: Record<string, string | string[] | undefined>): StatusChip | null {
  const value = typeof params.status === "string" ? params.status.toLowerCase() : "";
  const chip = STATUS_CHIPS.find((s) => s.toLowerCase() === value);
  if (chip) return chip;
  return params.adopted === "1" ? "Adopted" : null;
}

/**
 * The name / zone / enclosure filters from the URL, applied the same
 * way to the list query and to the count behind it — "38 deceased hidden"
 * has to count the animals this list would have shown, not every animal that
 * ever died.
 */
export type Filters = {
  q: string;
  /** The on-site zones picked, by id. */
  zoneIds: string[];
  /**
   * The Off-site chip: every zone with `internal = false`, by id, read when the page is (2026-10-08);
   * empty when the chip is not picked. Applied with `zoneIds`, as one more zone would be.
   */
  offsiteZoneIds: string[];
  enclosureId: string;
  /**
   * "No microchip": the residents that DO have a chip, left out. The list
   * view does not carry the column, and chipped residents are the few, so
   * their ids are read first and excluded rather than the reverse.
   */
  chippedIds: string[] | null;
  /**
   * An Adopted, Fostered or Hospitalised chip: only residents with that status. They sit in the
   * Lifecycle pseudo-zone, so zone and enclosure are not applied — the chips are offered only
   * where no zone chip, Unallocated or enclosure is set.
   */
  status: StatusChip | null;
  /**
   * The Unallocated chip, which sits with the zone chips: residents at the shelter with no
   * enclosure yet ('Unassigned'). Picked with zones, it adds to them, as another zone would.
   */
  unallocated: boolean;
  /** #onebx t8: who the record filters leave in (or, `exclude`, take out); null when there are none. */
  records?: RecordMatch | null;
};

export function applyFilters<
  Q extends {
    or(filters: string): Q;
    eq(column: string, value: string): Q;
    in(column: string, values: readonly string[]): Q;
    not(column: string, operator: string, value: string): Q;
  },
>(query: Q, { q, zoneIds: onSiteIds, offsiteZoneIds, enclosureId, chippedIds, status, unallocated, records }: Filters): Q {
  const zoneIds = [...onSiteIds, ...offsiteZoneIds];
  let next = query;
  if (q) {
    const term = q.replace(/[,()%]/g, "");
    next = next.or(
      `name.ilike.%${term}%,thai_name.ilike.%${term}%,other_names.ilike.%${term}%,resident_code.ilike.%${residentCodeTerm(term)}%`,
    );
  }
  // By status rather than zone: Unassigned, Hospital, Fostered and Adopted
  // all sit in the Lifecycle pseudo-zone (src/lib/residents/place.ts).
  // Picking that zone itself listed the adopted too, which is why it is no
  // longer offered (2026-10-08).
  if (status) {
    next = next.eq("current_status", status);
  }
  if (unallocated && zoneIds.length) {
    next = next.or(`zone_id.in.(${zoneIds.join(",")}),current_status.eq.${UNASSIGNED}`);
  } else if (unallocated) {
    next = next.eq("current_status", UNASSIGNED);
  } else if (zoneIds.length) {
    next = next.in("zone_id", zoneIds);
  }
  if (enclosureId) {
    next = next.eq("enclosure_id", enclosureId);
  }
  if (chippedIds?.length) {
    next = next.not("resident_id", "in", `(${chippedIds.join(",")})`);
  }
  if (records) {
    if (!records.exclude) next = next.in("resident_id", records.ids);
    else if (records.ids.length) next = next.not("resident_id", "in", `(${records.ids.join(",")})`);
  }
  return next;
}

/** The columns the (non-volunteer) residents list reads from `resident_list_view`. */
const LIST_COLUMNS =
  "resident_id, name, resident_code, thai_name, other_names, current_status, enclosure_id, enclosure_name, labels, zone_id, zone_name, zone_internal, zone_colour";

type Params = Record<string, string | string[] | undefined>;

/**
 * What the URL asks of /residents, resolved once: the zone chips, the enclosure that survives
 * them, and the toggles. The page and the spreadsheet download both read it, so a file cannot differ
 * from the list above the button (the backlog's "exactly as on screen").
 */
export async function resolveListView(supabase: Supabase, searchParams: Params) {
  const q = typeof searchParams.q === "string" ? searchParams.q.trim() : "";

  // Zones and enclosures come first: which ?zone= and ?enclosure= ids are
  // honoured depends on them, and the list query needs the survivors.
  const [zonesResult, enclosuresResult] = await Promise.all([
    supabase.from("zones").select("id, name, labels, internal, sort_order, colour"),
    supabase.from("enclosures").select("id, name, labels, zone_id, sort_order"),
  ]);

  // A failed read here must not become "no zones": the chips vanish and every ?zone= link is
  // dropped as stale, so the list quietly shows the wrong residents (docs/decisions/2026-10-11-silent-empty-reads.md).
  if (zonesResult.error) throw new Error(`Residents list: could not read zones: ${zonesResult.error.message}`);
  if (enclosuresResult.error) throw new Error(`Residents list: could not read enclosures: ${enclosuresResult.error.message}`);

  // Physical zones in the shelter's order (Settings → Zones), the Lifecycle
  // pseudo-zone last, as on /enclosures.
  const zones = [...(zonesResult.data ?? [])]
    .map((zone) => ({ ...zone, is_system: zone.name === SYSTEM_ZONE }))
    .sort((a, b) => Number(a.is_system) - Number(b.is_system) || byShelterOrder(a, b));
  // Zone by zone, each in its order (Settings → Enclosures), for the Enclosure select.
  const allEnclosures = enclosuresInShelterOrder(enclosuresResult.data ?? [], zones);

  // The Lifecycle pseudo-zone is not a zone chip here (2026-10-08): its place is taken by
  // Unallocated and the status chips. Only physical zones are picked, and its enclosures (Adopted,
  // Hospital …) are not in the Enclosure select.
  const physicalZones = zones.filter((zone) => !zone.is_system);
  const lifecycleZone = zones.find((zone) => zone.is_system);
  // The chips picked, as on /enclosures (readZonePick): on-site zone ids and `offsite`, the one
  // chip for every off-site zone. Stale zones are dropped, not obeyed (decisions.md, 2026-09-25).
  const zoneIds = readZonePick(physicalZones, searchParams.zone, searchParams.place);
  // A link from before 2026-10-08 that picked the Lifecycle zone ("Status") now means
  // Unallocated, and so does the old On-site place, which counted the unallocated as on site.
  const unallocated =
    searchParams.unallocated === "1" ||
    searchParams.place === "internal" ||
    Boolean(lifecycleZone && parseZoneIds(searchParams.zone).includes(lifecycleZone.id));

  /** The enclosures the Enclosure select offers under these chips: all of them when none is picked. */
  function enclosuresIn(nextZones: string[], nextUnallocated = false) {
    const ids = zoneIdsOf(physicalZones, nextZones);
    // Unallocated alone: those residents have no enclosure to pick.
    if (nextUnallocated && !ids.length) return [];
    const offered = new Set(ids.length ? ids : physicalZones.map((zone) => zone.id));
    return allEnclosures.filter((enclosure) => offered.has(enclosure.zone_id));
  }
  const enclosures = enclosuresIn(zoneIds, unallocated);
  const requestedEnclosure =
    typeof searchParams.enclosure === "string" ? searchParams.enclosure : "";
  // Dropped the same way when it is outside the place or the picked zones.
  const enclosureId = enclosures.some((e) => e.id === requestedEnclosure) ? requestedEnclosure : "";

  // Deceased residents are hidden unless ?all=1 says otherwise.
  const showAll = searchParams.all === "1";
  // "No microchip" (the encouraging-chipping nudge): kept across every
  // other filter, like the search.
  const noChip = searchParams.nochip === "1";
  // The status chips belong to a list with no zone, Unallocated or enclosure
  // picked: these animals are in no enclosure, so any of those would empty it.
  const status =
    zoneIds.length === 0 && !unallocated && !enclosureId
      ? parseStatusChip(searchParams)
      : null;
  const chippedIds = noChip
    ? await (async () => {
        const chipped = await supabase
          .from("residents")
          .select("id")
          .not("microchip_number", "is", null)
          .returns<{ id: string }[]>();
        // Failing to empty would make "no microchip" match every resident.
        if (chipped.error) throw new Error(`Residents list: could not read microchips: ${chipped.error.message}`);
        return (chipped.data ?? []).map((row) => row.id);
      })()
    : null;
  const record = await loadRecordFilters(supabase, searchParams);
  const sort = parseSort(searchParams);
  // Position in the shelter's own order, for the columns the database cannot rank (sortByPlace).
  const ranks = {
    zone: new Map(zones.map((zone, index) => [zone.id, index])),
    enclosure: new Map(allEnclosures.map((enclosure, index) => [enclosure.id, index])),
  };
  const filters: Filters = {
    q,
    zoneIds: zoneIds.filter((id) => id !== OFFSITE),
    offsiteZoneIds: zoneIds.includes(OFFSITE) ? zoneIdsOf(physicalZones, [OFFSITE]) : [],
    enclosureId,
    chippedIds,
    status,
    unallocated,
    records: record.match,
  };

  return { q, sort, ranks, zones, physicalZones, allEnclosures, enclosures, enclosuresIn, zoneIds, unallocated, enclosureId, showAll, noChip, status, chippedIds, filters, records: record.applied, denied: record.denied };
}

export type ListView = Awaited<ReturnType<typeof resolveListView>>;

/** The list's view, its column list and its id column. */
export function listSource() {
  return {
    table: "resident_list_view",
    idColumn: "resident_id",
    // A plain string: the typed select parser cannot follow a long column list.
    columns: LIST_COLUMNS as string,
  };
}

/**
 * The rows `listQuery` returned, put in the order the URL asks for. A no-op for the columns the
 * database already ordered; Zone, Enclosure and Location are ranked here. The page and the download both
 * call it, which is what keeps the file in the order on screen.
 */
export function inListOrder<T extends { name: string; enclosure_id: string | null; zone_id: string | null; zone_name: string | null; current_status: string | null }>(
  view: ListView,
  rows: T[],
): T[] {
  return DB_ORDER[view.sort.key] ? rows : sortByPlace(rows, view.sort, view.ranks);
}

/**
 * The list's own query string, carried to a resident (`?list=…`) so the hub's back link can return to the same
 * filtered list. Only a bare query is accepted and it is always re-prefixed with `/residents`, so the link can
 * never point off the site; anything else gives plain `/residents`.
 */
export function residentsListHref(raw: string | string[] | undefined): string {
  const qs = typeof raw === "string" ? raw.replace(/^\?/, "") : "";
  if (!qs || qs.length > 500 || /[\u0000-\u001f\s#]/.test(qs)) return "/residents";
  return `/residents?${qs}`;
}

/**
 * The residents the list shows for a view: the list's source, by name, deceased left out unless
 * Show all is on, every filter applied; `ids`, when given, narrows that to the ticked rows. The
 * caller adds `.returns<…>()`. It NEVER carries a limit or range: the download shares it and must
 * get every resident. The page puts its own range on its own call (listPage); the download pages round the
 * API's row ceiling (listAllRows).
 */
export function listQuery(supabase: Supabase, view: ListView, ids: string[] = [], columns: string = listSource().columns, count = false) {
  const source = listSource();
  let query = supabase
    .from(source.table as "resident_list_view")
    .select(columns, count ? { count: "exact" } : undefined)
    .order(DB_ORDER[view.sort.key] ?? "name", { ascending: view.sort.dir === "asc" });
  // Ties, and the columns the database cannot rank, fall back to name.
  if (view.sort.key !== "name") query = query.order("name");
  // A unique last key, so a resident cannot repeat or vanish across two pages (or two requests).
  query = query.order(source.idColumn);
  // The Deceased chip asks for the dead; stripping them here would leave it showing nothing.
  if (!view.showAll && view.filters.status !== DECEASED) {
    query = query.or(NOT_DECEASED);
  }
  const filtered = applyFilters(query, view.filters);
  return ids.length ? filtered.in(source.idColumn, ids) : filtered;
}

/** Every resident the view matches, in list order, however many there are: the download's read. */
export async function listAllRows<T extends PlaceRow>(supabase: Supabase, view: ListView, ids: string[] = []): Promise<T[]> {
  const rows = await readAllRows<T>((from, to) => listQuery(supabase, view, ids).range(from, to));
  return inListOrder(view, rows);
}

type PlaceRow = { name: string; enclosure_id: string | null; zone_id: string | null; zone_name: string | null; current_status: string | null };
const PLACE_COLUMNS = "resident_id, name, enclosure_id, zone_id, zone_name, current_status";

/**
 * One page of the list, in list order, and how many residents the whole list holds. A sort the database does is
 * ranged in the query. Zone, Enclosure and Location are ranked here, so every matching resident's id and place is
 * read first, ranked, cut to the page, and only those rows are then read in full: the order is decided over the whole list.
 */
export async function listPage<T extends PlaceRow & { resident_id: string }>(
  supabase: Supabase,
  view: ListView,
  page: number,
): Promise<{ rows: T[]; total: number; error: { message: string } | null }> {
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  if (DB_ORDER[view.sort.key]) {
    const res = await listQuery(supabase, view, [], listSource().columns, true).range(from, to).returns<T[]>();
    if (res.error && res.error.code === "PGRST103") {
      // A page past the end: the count still tells the caller where the list ends.
      const head = await listQuery(supabase, view, [], listSource().columns, true).range(0, 0).returns<T[]>();
      return { rows: [], total: head.count ?? 0, error: head.error };
    }
    return { rows: res.data ?? [], total: res.count ?? 0, error: res.error };
  }
  try {
    const slim = await readAllRows<T>((a, b) => listQuery(supabase, view, [], PLACE_COLUMNS).range(a, b));
    const ranked = sortByPlace(slim, view.sort, view.ranks);
    const ids = ranked.slice(from, to + 1).map((row) => row.resident_id);
    if (!ids.length) return { rows: [], total: ranked.length, error: null };
    const full = await listQuery(supabase, view, ids).returns<T[]>();
    if (full.error) return { rows: [], total: ranked.length, error: full.error };
    const byId = new Map((full.data ?? []).map((row) => [row.resident_id, row]));
    return { rows: ids.flatMap((id) => byId.get(id) ?? []), total: ranked.length, error: null };
  } catch (e) {
    // eslint-disable-next-line local/no-raw-error-message -- wrapped as an error object; whoever shows it words it with dbErrorText()
    return { rows: [], total: 0, error: { message: e instanceof Error ? e.message : String(e) } };
  }
}


