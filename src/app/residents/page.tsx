import { ActionButton } from "@/components/ActionButton";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { requirePermission } from "@/lib/permissions/require";
import { chipFromSearch } from "@/lib/residents/microchip";
import { FocusSearch } from "./FocusSearch";
import { AdvancedFilters } from "@/components/FoldedBar";
import { FilterTags } from "@/components/FilterTags";
import { getT } from "@/lib/i18n/get-t";
import { placeName } from "@/lib/enclosures/names";
import { OFFSITE, tidiedQuery, toggleZone, zoneChipOrder } from "@/lib/enclosures/place";
import { DECEASED } from "@/lib/residents/status";
import { exportFilename } from "@/lib/residents/export";
import { loadListPhotos } from "@/lib/residents/list-photos";
import {
  applyFilters,
  listPage,
  listSource,
  resolveListView,
  STATUS_CHIPS,
  type StatusChip,
} from "@/lib/residents/list-view";
import { nextSort, parseSort, sortParams, SORT_KEYS, type ListSort, type SortKey } from "@/lib/residents/sort";
import { PAGE_SIZE, pageCount, pageRange, parsePage } from "@/lib/residents/paging";
import { PlaceZoneChips } from "@/components/PlaceZoneChips";
import { ResidentsTable, type ResidentRow } from "./ResidentsTable";
import { readSentence } from "./ask";
import { isStartAgain, mergeResidents, type PlaceSet } from "@/lib/search/follow-up";
import { RECORD_PARAMS } from "@/lib/residents/sentence-words";
import { formatDate } from "@/lib/format";
import { recordName } from "@/lib/residents/record-filters";
import { recordTag } from "@/lib/residents/record-tags";
import type { RecordParams } from "@/lib/residents/sentence-words";
import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS } from "@/components/hub-icons";
import { labelIn } from "@/lib/i18n/labels";
import { dbErrorText } from "@/lib/db-error-text";

function buildHref(sort: ListSort, params: {
  zones: string[];
  q: string;
  enclosure: string;
  all: boolean;
  noChip: boolean;
  status: StatusChip | null;
  unallocated: boolean;
  records?: RecordParams;
}) {
  const search = new URLSearchParams(Object.entries(params.records ?? {}));
  if (params.zones.length) search.set("zone", params.zones.join(","));
  if (params.unallocated) search.set("unallocated", "1");
  if (params.q) search.set("q", params.q);
  if (params.enclosure) search.set("enclosure", params.enclosure);
  if (params.all) search.set("all", "1");
  if (params.noChip) search.set("nochip", "1");
  if (params.status) search.set("status", params.status.toLowerCase());
  for (const [key, value] of Object.entries(sortParams(sort))) search.set(key, value);
  // Commas read better than %2C in a shared link, and parse the same.
  const qs = search.toString().replace(/%2C/gi, ",");
  return qs ? `/residents?${qs}` : "/residents";
}

export default async function ResidentsPage(props: PageProps<"/residents">) {
  const searchParams = await props.searchParams;
  const q = typeof searchParams.q === "string" ? searchParams.q.trim() : "";

  // The doorway (#rshel): the list reads resident.record (the Download button below asks the same), so a login holding no
  // card with it goes to /no-access, as /contacts does.
  // The dictionary and the guard are independent reads: started together, so the page waits for the slower, not both.
  const [{ t, locale }, { supabase, perms }] = await Promise.all([getT(), requirePermission("resident.record", "read")]);

  // A chip scanner types 15 digits and presses Enter. An exact match goes
  // straight to that resident whatever the place, zone or deceased filters
  // say (RLS still limits a doctor to their clinic's residents); an unknown
  // chip offers a new resident. Anything else is the usual name search.
  const chipQuery = chipFromSearch(q);
  if (chipQuery) {
    const { data: hit } = await supabase
      .from("residents")
      .select("id")
      .eq("microchip_number", chipQuery)
      .limit(1)
      .returns<{ id: string }[]>();
    if (hit?.[0]) redirect(`/residents/${hit[0].id}`);
  }
  const canRegister = chipQuery ? can(await loadPermissions(), "resident.register") : false;

  // #onebx t4: a sentence only sets the filters below, by redirecting to their address; a plain name, ID or chip is
  // searched as it is. `said` keeps what was asked, so what was not understood stays said.
  const said = typeof searchParams.said === "string" ? searchParams.said.trim().slice(0, 200) : "";
  // #onebx t9: "start again" empties the list's filters; a sentence typed over a filtered list (next=1) narrows it.
  if (isStartAgain(q)) redirect("/residents");
  const prev = typeof searchParams.prev === "string" ? searchParams.prev.trim() : "";
  const next = searchParams.next === "1";
  // With said= and no next=, q is the name search a follow-up kept, not something newly typed.
  const typed = chipQuery || q === prev || (said && !next) ? "" : q.slice(0, 200);
  const follow = next && !!typed;
  const asking = typed || said;
  const read = asking ? await readSentence(supabase, asking, follow || asking === said) : null;
  if (typed && read?.sentence) {
    let f: PlaceSet = { ...read.filters, records: read.records };
    if (follow) {
      const now = await resolveListView(supabase, { ...searchParams, q: prev });
      const kept = Object.fromEntries(RECORD_PARAMS.flatMap((k) => (typeof searchParams[k] === "string" ? [[k, searchParams[k]]] : [])));
      f = mergeResidents(
        { zones: now.zoneIds, enclosure: now.enclosureId, status: now.status?.toLowerCase() ?? "", unallocated: now.unallocated, all: now.showAll, noChip: now.noChip, records: kept },
        f,
        read.zoneOf,
      );
    }
    const asked = buildHref(parseSort(searchParams), {
      zones: f.zones,
      q: follow ? prev : "",
      enclosure: f.enclosure,
      all: f.all,
      noChip: f.noChip,
      status: STATUS_CHIPS.find((s) => s.toLowerCase() === f.status) ?? null,
      unallocated: f.unallocated,
      records: f.records,
    });
    redirect(`${asked}${asked.includes("?") ? "&" : "?"}said=${encodeURIComponent(typed)}`);
  }

  const page = parsePage(searchParams.page);
  const view = await resolveListView(supabase, searchParams);
  const { sort, zones, physicalZones, allEnclosures, enclosures, enclosuresIn, zoneIds, unallocated, enclosureId, showAll, noChip, status, chippedIds, filters } = view;
  // The record filters in force, as the address carries them: every link below keeps them.
  const records: RecordParams = Object.fromEntries(view.records.map((r) => [r.kind, r.value]));
  const build = (nextSort: ListSort, params: Parameters<typeof buildHref>[1]) => buildHref(nextSort, { records, ...params });

  // An old ?place= link, an off-site zone's own id or the Lifecycle zone's is read as the chips
  // that mean the same (resolveListView), and the URL is tidied to them (2026-10-08).
  const tidied = tidiedQuery(searchParams, {
    zone: zoneIds.join(","),
    unallocated: unallocated ? "1" : "",
  });
  if (tidied !== null) redirect(tidied ? `/residents?${tidied}` : "/residents");

  /**
   * The list with a different set of zone chips, everything else kept that
   * still applies: the enclosure only if it is under the new chips.
   */
  function hrefFor(nextZones: string[], nextUnallocated = unallocated) {
    return build(sort, {
      zones: nextZones,
      q,
      enclosure: enclosuresIn(nextZones, nextUnallocated).some((e) => e.id === enclosureId)
        ? enclosureId
        : "",
      all: showAll,
      noChip,
      // Dropped with a zone: they would contradict it.
      status: null,
      unallocated: nextUnallocated,
    });
  }

  /**
   * The same list with the deceased toggle flipped. Like the status chips it takes over the list:
   * the deceased sit in the Lifecycle pseudo-zone, so with a zone picked it would show none of them.
   */
  function toggleHref(all: boolean) {
    return build(sort, { zones: [], q, enclosure: "", all, noChip, status, unallocated: false });
  }

  /** The same list with "No microchip" flipped, other filters kept. */
  function noChipHref(next: boolean) {
    return build(sort, { zones: zoneIds, q, enclosure: enclosureId, all: showAll, noChip: next, status, unallocated });
  }

  /** A status chip picked (or, null, taken off); on, it clears the zones, Unallocated and enclosure. */
  function statusHref(next: StatusChip | null) {
    return build(sort, {
      zones: [],
      q,
      enclosure: "",
      all: showAll,
      noChip,
      status: next,
      unallocated: false,
    });
  }

  /** Keeps what was asked on a link that changes the order or the page, not the filters. */
  const withSaid = (href: string) => (said ? `${href}${href.includes("?") ? "&" : "?"}said=${encodeURIComponent(said)}` : href);

  /** The heading click: that column A to Z, or the same column reversed; every filter kept. */
  const sortLinks = Object.fromEntries(
    SORT_KEYS.map((key) => [
      key,
      withSaid(build(nextSort(sort, key), { zones: zoneIds, q, enclosure: enclosureId, all: showAll, noChip, status, unallocated })),
    ]),
  ) as Record<SortKey, string>;

  /** This list at another page: every filter and the sort kept. */
  function pageHref(n: number) {
    const base = withSaid(build(sort, { zones: zoneIds, q, enclosure: enclosureId, all: showAll, noChip, status, unallocated }));
    if (n <= 1) return base;
    return base + (base.includes("?") ? "&" : "?") + `page=${n}`;
  }

  const { table: listTable, idColumn } = listSource();

  // Counted in both modes: hidden, it is what the toggle would reveal; shown,
  // it says how many of the rows on screen are past animals.
  // Adopted, fostered and hospitalised animals matching a search are in no
  // enclosure, so a filter can hide them without a word — the same silent
  // miss the deceased count guards against. Any zone chip (Off-site too: they
  // sit in the Lifecycle zone, not an off-site one), Unallocated or enclosure
  // hides all three; another status chip hides all but its own. Counted
  // ignoring those filters, and only when hidden.
  const narrowed = zoneIds.length > 0 || unallocated || Boolean(enclosureId);
  const hiddenStatuses = q
    ? STATUS_CHIPS.filter((s) => s !== DECEASED && s !== status && (status !== null || narrowed))
    : [];
  const deceasedCountQuery = supabase
    .from(listTable as "resident_list_view")
    .select(idColumn, { count: "exact", head: true })
    .eq("current_status", DECEASED);

  const [residentsResult, deceased, statusMatches] = await Promise.all([
    listPage<ResidentRow>(supabase, view, page),
    applyFilters(deceasedCountQuery, filters),
    Promise.all(
      hiddenStatuses.map(async (s) => {
        const { count } = await applyFilters(
          supabase
            .from(listTable as "resident_list_view")
            .select(idColumn, { count: "exact", head: true })
            .eq("current_status", s),
          { q, zoneIds: [], offsiteZoneIds: [], enclosureId: "", chippedIds, status: null, unallocated: false, records: filters.records },
        );
        return { status: s, count: count ?? 0 };
      }),
    ),
  ]);

  const { error, rows: residents, total } = residentsResult;
  const photos = await loadListPhotos(supabase, residents.map((r) => r.resident_id));
  // What is on inside the Advanced filters bar; the search box is always in sight, so it does not count.
  const activeFilters = zoneIds.length + view.records.length + [unallocated, enclosureId, showAll, noChip, status].filter(Boolean).length;
  // Remounts the fields after a chip or Clear, which navigate on the client, instead of leaving their old values.
  const formKey = `${said}|${zoneIds.join(",")}|${unallocated}|${q}|${enclosureId}|${showAll}|${noChip}|${status}|${sort.key}${sort.dir}|${JSON.stringify(records)}`;
  const narrowing = Boolean(q || zoneIds.length > 0 || unallocated || enclosureId || showAll || noChip || status || view.records.length > 0 || said);
  // The same filters as tags, in sight while the bar is folded; each link takes that one off.
  const zoneName = new Map(physicalZones.map((z) => [z.id, placeName(locale, z.name, labelIn(z.labels, "name", locale))]));
  const tags = [
    ...(q && !chipQuery && (said || activeFilters > 0) ? [{ key: "q", label: `“${q}”`, href: build(sort, { zones: zoneIds, q: "", enclosure: enclosureId, all: showAll, noChip, status, unallocated }) }] : []),
    ...zoneIds.map((id) => ({ key: id, label: id === OFFSITE ? t.enclosures.offsiteChip : (zoneName.get(id) ?? id), href: hrefFor(toggleZone(zoneIds, id)) })),
    ...(unallocated ? [{ key: "unallocated", label: t.residents.list.unallocatedFilter, href: hrefFor(zoneIds, false) }] : []),
    ...(enclosureId
      ? [{
          key: "enclosure",
          label: enclosures.filter((e) => e.id === enclosureId).map((e) => placeName(locale, e.name, labelIn(e.labels, "name", locale)))[0] ?? t.residents.list.enclosure,
          href: build(sort, { zones: zoneIds, q, enclosure: "", all: showAll, noChip, status, unallocated }),
        }]
      : []),
    ...(showAll ? [{ key: "all", label: t.residents.list.showAllDeceased, href: toggleHref(false) }] : []),
    ...(status ? [{ key: "status", label: t.residents.list.statusFilter[status], href: statusHref(null) }] : []),
    ...(noChip ? [{ key: "nochip", label: t.residents.list.noMicrochip, href: noChipHref(false) }] : []),
    ...view.records.map((r) => {
      const rest = { ...records };
      delete rest[r.kind];
      return {
        key: r.kind,
        label: recordTag(t.residents.list.records, r, recordName(r, locale), (d) => formatDate(d, locale)),
        href: build(sort, { zones: zoneIds, q, enclosure: enclosureId, all: showAll, noChip, status, unallocated, records: rest }),
      };
    }),
  ].map((tag) => ({ ...tag, removeLabel: t.common.removeFilter(tag.label) }));
  // What the sentence asked for that was not applied: words nobody could read, and filters the list cannot combine.
  const unread = read?.sentence && said ? read.unread : [];
  const clash = (read?.sentence && said ? read.filters.clash : []).map((c) =>
    c.kind === "status"
      ? t.residents.list.statusFilter[STATUS_CHIPS.find((s) => s.toLowerCase() === c.id)!]
      : (allEnclosures.filter((e) => e.id === c.id).map((e) => placeName(locale, e.name, labelIn(e.labels, "name", locale)))[0] ?? t.residents.list.enclosure),
  );
  const quoted = (parts: string[]) => parts.map((p) => `“${p}”`).join(", ");
  // A record the login's cards do not open is said, and left off (#onebx t8).
  const denied = [...new Set(view.denied.map((kind) => t.residents.list.records.kind[kind]))];
  const warning = [
    denied.length ? t.residents.list.records.denied(denied.join(", ")) : "",
    unread.length ? t.residents.list.notUnderstood(quoted(unread)) : "",
    clash.length ? t.residents.list.cannotCombine(quoted(clash)) : "",
  ].filter(Boolean).join(" ");
  const pages = pageCount(total);
  // A page past the end (a stale link, a filter that narrowed the list) goes to the last page, not an empty list.
  if (!error && page > pages) redirect(pageHref(pages));
  // The download asks the server for this same list: the page's own query string, nothing re-derived.
  const exportParams = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === "string" && key !== "page") exportParams.set(key, value);
  }
  const exportHref = `/residents/export${exportParams.size ? `?${exportParams}` : ""}`;
  const shown = total;
  const range = pageRange(page, total);
  const deceasedCount = deceased.count ?? 0;
  // Where a deceased name match is shown from: this list with the toggle on.
  const deceasedMatchesHref = toggleHref(true);
  // Show all, the status chips and No microchip share a look: a pill, 44 px tall on a phone.
  const toggleChip = (on: boolean) =>
    `inline-flex min-h-11 items-center rounded-full border px-3 py-2 text-sm font-medium has-[[data-pending]]:border-primary has-[[data-pending]]:text-primary pointer-fine:md:min-h-0 ${
      on
        ? "border-primary bg-primary/10 text-primary"
        : "border-border bg-surface text-muted hover:text-foreground"
    }`;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">
          {t.residents.list.pageTitle}
        </h1>
        {!error && (
          <p className="text-sm text-muted">
            {t.residents.list.count(shown)}
            {total > PAGE_SIZE && <> · {t.residents.list.pageRange(range.from, range.to, total)}</>}
            {deceasedCount > 0 && (
              <>
                {" · "}
                {showAll || status === DECEASED ? (
                  t.residents.list.deceasedIncluded(deceasedCount)
                ) : q ? (
                  // A name search must never tell staff that a past animal
                  // does not exist. The list stays as it is and points at the
                  // deceased matches, rather than silently changing mode.
                  <>
                    {t.residents.list.deceasedMatches(deceasedCount)}
                    {" — "}
                    <Link
                      href={deceasedMatchesHref}
                      className="font-medium text-primary hover:underline"
                    >
                      {t.residents.list.deceasedMatchesShow}
                    </Link>
                  </>
                ) : (
                  t.residents.list.deceasedHidden(deceasedCount)
                )}
              </>
            )}
          </p>
        )}
        {statusMatches.map(
          (match) =>
            match.count > 0 && (
              <p key={match.status} className="text-sm text-muted">
                {t.residents.list.statusMatches[match.status](match.count)}
                {" — "}
                <Link
                  href={statusHref(match.status)}
                  className="font-medium text-primary hover:underline"
                >
                  {t.residents.list.deceasedMatchesShow}
                </Link>
              </p>
            ),
        )}
        {status && (
          <p className="text-sm text-muted">{t.residents.list.statusOnly[status]}</p>
        )}
      </div>

      {chipQuery && (
        <p className="flex flex-wrap items-center gap-3 rounded border border-border bg-surface px-3 py-2 text-sm text-foreground">
          {t.residents.list.chipNotFound(chipQuery)}
          {canRegister && (
            <ActionLink
              href={`/residents/new?chip=${chipQuery}`}
              label={t.residents.list.chipNewResident}
              icon={ACTION_ICONS.add}
              variant="primary"
              iconOnlyOnMobile={false}
            />
          )}
        </p>
      )}

      {/* The search box is always in sight and also takes a sentence (#onebx t4); everything else folds into Advanced filters (t10). */}
      <form id="resident-search" key={formKey} className="flex flex-wrap items-end gap-2" method="get" role="search">
        {/* Keep the zones and deceased toggle when the form is submitted. */}
        {zoneIds.length > 0 && <input type="hidden" name="zone" value={zoneIds.join(",")} />}
        {unallocated && <input type="hidden" name="unallocated" value="1" />}
        {showAll && <input type="hidden" name="all" value="1" />}
        {noChip && <input type="hidden" name="nochip" value="1" />}
        {status && <input type="hidden" name="status" value={status.toLowerCase()} />}
        {Object.entries({ ...records, ...sortParams(sort) }).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {narrowing && <input type="hidden" name="next" value="1" />}
        {narrowing && q && <input type="hidden" name="prev" value={q} />}
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1 md:max-w-md">
          <label htmlFor="q" className="text-sm font-medium text-muted">
            {t.residents.list.search}
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder={narrowing ? t.residents.list.followHint : t.residents.list.searchPlaceholder}
            className="w-full rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
          />
          <FocusSearch inputId="q" />
        </div>
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.filter}>
          {t.residents.list.filter}
        </ActionButton>
        {narrowing && (
          <Link href="/residents" className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-foreground">
            {t.residents.list.clear}
          </Link>
        )}
      </form>

      <AdvancedFilters label={t.common.advancedFilters} badge={activeFilters > 0 ? t.common.filtersOn(activeFilters) : null}>
        <PlaceZoneChips
          allZonesHref={hrefFor([], false)}
          // The same row as /enclosures: on-site zones, then Off-site for every off-site zone.
          zones={zoneChipOrder(physicalZones).map((zone) =>
            zone === OFFSITE
              ? {
                  id: OFFSITE,
                  name: t.enclosures.offsiteChip,
                  labels: null,
                  colour: null,
                  href: hrefFor(toggleZone(zoneIds, OFFSITE)),
                  active: zoneIds.includes(OFFSITE),
                }
              : {
                  id: zone.id,
                  name: zone.name,
                  labels: zone.labels,
                  colour: zone.colour,
                  href: hrefFor(toggleZone(zoneIds, zone.id)),
                  active: zoneIds.includes(zone.id),
                },
          )}
          // In place of the Lifecycle zone ("Status"), which listed the adopted too (2026-10-08),
          // last in the row as /enclosures' Status chip is.
          extra={{
            label: t.residents.list.unallocatedFilter,
            href: hrefFor(zoneIds, !unallocated),
            active: unallocated,
          }}
        />


        <div className="flex flex-wrap items-end gap-3">
          {/* The enclosure filter is desktop-only; phones browse by zone → enclosure → residents at /enclosures
              instead. It lists only the enclosures under the zone chips above, and submits with the search form. */}
          <div className="hidden items-end gap-2 md:flex">
            <div className="flex flex-col gap-1">
              <label htmlFor="enclosure" className="text-sm font-medium text-muted">
                {t.residents.list.enclosure}
              </label>
              <select
                key={formKey}
                id="enclosure"
                name="enclosure"
                form="resident-search"
                defaultValue={enclosureId}
                className="w-48 rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
              >
                <option value="">{t.residents.list.allEnclosures}</option>
                {enclosures.map((enclosure) => (
                  <option key={enclosure.id} value={enclosure.id}>
                    {placeName(locale, enclosure.name, labelIn(enclosure.labels, "name", locale))}
                  </option>
                ))}
              </select>
            </div>
            <ActionButton type="submit" form="resident-search" icon={ACTION_ICONS.filter}>
              {t.residents.list.filter}
            </ActionButton>
          </div>
          {/* A link, not a checkbox: flipping it changes the list straight
              away rather than waiting for Filter. On phones too — it is the
              only way back to a resident who has died. */}
          <Link href={toggleHref(!showAll)} className={toggleChip(showAll)}>
            {showAll
              ? t.residents.list.hideDeceased
              : t.residents.list.showAllDeceased}
          </Link>
          {/* One at a time; tapping the one that is on takes it off. */}
          {STATUS_CHIPS.map((s) => (
            <Link
              key={s}
              href={statusHref(status === s ? null : s)}
              aria-current={status === s ? "true" : undefined}
              className={toggleChip(status === s)}
            >
              {t.residents.list.statusFilter[s]}
            </Link>
          ))}
          <Link href={noChipHref(!noChip)} className={toggleChip(noChip)}>
            {t.residents.list.noMicrochip}
          </Link>
        </div>
      </AdvancedFilters>

      <FilterTags label={t.common.showing} tags={tags} note={said ? t.residents.list.youAsked(said) : null} warning={warning || null} />

      {error && (
        <p className="text-sm text-danger">
          {t.residents.list.couldntLoad}: {await dbErrorText("residents", error)}
        </p>
      )}

      <ResidentsTable
        residents={residents}
        photos={photos}
        sort={sort}
        sortLinks={sortLinks}
        exportHref={exportHref}
        canRegister={can(perms, "resident.register")}
        // Same rule as the playing cards page asks (#onebx t13).
        canPrintCards={can(perms, "facility.signage_print", "read")}
        actions={{
          logImmunizations: can(perms, "medical.immunizations", "edit"),
          bookVisit: can(perms, "visit.book"),
          // The export route's own rule: the file needs a read of the record.
          download: can(perms, "resident.record", "read"),
        }}
        exportFilename={exportFilename({ ...filters, showAll, noChip }, 0)}
      />

      {pages > 1 && (
        <nav aria-label={t.residents.list.pagesLabel} className="flex flex-wrap items-center justify-between gap-3 text-sm">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={toggleChip(false)}>
              {t.residents.list.previousPage}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">{t.residents.list.pageOf(page, pages)}</span>
          {page < pages ? (
            <Link href={pageHref(page + 1)} className={toggleChip(false)}>
              {t.residents.list.nextPage}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </main>
  );
}
