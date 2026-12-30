"use client";

import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useRef } from "react";
import { AdvancedFilters } from "@/components/FoldedBar";
import { FilterTags } from "@/components/FilterTags";
import { placeName } from "@/lib/enclosures/names";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { PlaceZoneChips } from "@/components/PlaceZoneChips";
import { ENCLOSURE_SORTS, type EnclosureSort } from "@/lib/enclosures/sort";
import { OFFSITE, toggleZone, zoneChipOrder } from "@/lib/enclosures/place";
import { labelIn, type Labels } from "@/lib/i18n/labels";

type ZoneOption = {
  id: string;
  name: string;
  labels: Labels;
  internal: boolean;
  colour: string | null;
  /** The Lifecycle pseudo-zone: its chip comes last, after Off-site. */
  is_system: boolean;
};

function buildHref(params: {
  zones?: string[];
  q?: string;
  sort?: EnclosureSort;
  maint?: boolean;
}) {
  const search = new URLSearchParams();
  if (params.zones?.length) search.set("zone", params.zones.join(","));
  if (params.q) search.set("q", params.q);
  if (params.sort && params.sort !== "zone") search.set("sort", params.sort);
  if (params.maint) search.set("maint", "open");
  // Commas read better than %2C in a shared link, and parse the same.
  const qs = search.toString().replace(/%2C/gi, ",");
  return qs ? `/enclosures?${qs}` : "/enclosures";
}

/**
 * The search box, then the "Advanced filters" bar, then tags for what is on (#onebx t7).
 * In the bar: one row of zone chips that narrow to one or more zones (`?zone=a,b` — tap
 * to add or remove; `offsite` is the one chip for every off-site zone, and
 * the Status chip, the Lifecycle cards, comes last), an enclosure-name
 * search, a sort picker and, for roles that can
 * read maintenance, a "Has open maintenance" toggle (`?maint=open`).
 * Everything is plain GET navigation so the browser's back button returns
 * to the same filtered view after opening an enclosure.
 */
export function EnclosureFilters({
  zones,
  zoneIds,
  q,
  sort,
  maintOpen,
  canFilterMaintenance,
}: {
  /** Every zone, in the shelter's order; zoneChipOrder makes the chips. */
  zones: ZoneOption[];
  /** Chosen chips (zone ids and `offsite`), already read by the page (readZonePick). */
  zoneIds: string[];
  q: string;
  sort: EnclosureSort;
  maintOpen: boolean;
  canFilterMaintenance: boolean;
}) {
  const { t, locale } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  const hasFilters = Boolean(zoneIds.length || q || sort !== "zone" || maintOpen);
  const rest = { q, sort, maint: maintOpen };

  const sortLabels: Record<EnclosureSort, string> = {
    zone: t.enclosures.sortZone,
    name: t.enclosures.sortName,
    occupancy: t.enclosures.sortOccupancy,
  };

  const zoneName = (z: ZoneOption) => placeName(locale, z.name, labelIn(z.labels, "name", locale));
  const tags = [
    ...zoneIds.map((id) => {
      const zone = zones.find((z) => z.id === id);
      return { key: id, label: id === OFFSITE || !zone ? t.enclosures.offsiteChip : zoneName(zone), href: buildHref({ ...rest, zones: toggleZone(zoneIds, id) }) };
    }),
    ...(sort !== "zone" ? [{ key: "sort", label: `${t.enclosures.sort}: ${sortLabels[sort]}`, href: buildHref({ ...rest, sort: "zone", zones: zoneIds }) }] : []),
    ...(maintOpen ? [{ key: "maint", label: t.enclosures.hasOpenMaintenance, href: buildHref({ ...rest, maint: false, zones: zoneIds }) }] : []),
  ].map((tag) => ({ ...tag, removeLabel: t.common.removeFilter(tag.label) }));
  const submit = () => formRef.current?.requestSubmit();
  const key = `${zoneIds.join(",")}|${q}|${sort}|${maintOpen}`;

  return (
    <div className="flex flex-col gap-3">
      {/* Not keyed itself, so the bar stays open when a chip inside it is pressed; the fields are, to follow the address. */}
      <form ref={formRef} method="get" role="search" className="flex flex-col gap-3">
        <div key={key} className="flex flex-wrap items-end gap-3">
          {zoneIds.length > 0 && <input type="hidden" name="zone" value={zoneIds.join(",")} />}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <label htmlFor="q" className="text-sm font-medium text-muted">
              {t.enclosures.search}
            </label>
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder={t.enclosures.searchPlaceholder}
              className="w-full rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <button
            type="submit"
            className="min-h-11 rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover md:min-h-0"
          >
            {t.enclosures.filter}
          </button>
          {hasFilters && (
            <ActionLink href="/enclosures" label={t.enclosures.clear} icon={ACTION_ICONS.clear} iconOnlyOnMobile={false} />
          )}
        </div>
        <AdvancedFilters label={t.common.advancedFilters} badge={tags.length ? t.common.filtersOn(tags.length) : null}>
          <PlaceZoneChips
            allZonesHref={buildHref(rest)}
            zones={zoneChipOrder(zones).map((zone) =>
              zone === OFFSITE
                ? {
                    id: OFFSITE,
                    name: t.enclosures.offsiteChip,
                    labels: null,
                    colour: null,
                    href: buildHref({ ...rest, zones: toggleZone(zoneIds, OFFSITE) }),
                    active: zoneIds.includes(OFFSITE),
                  }
                : {
                    id: zone.id,
                    name: zone.name,
                    labels: zone.labels,
                    colour: zone.colour,
                    href: buildHref({ ...rest, zones: toggleZone(zoneIds, zone.id) }),
                    active: zoneIds.includes(zone.id),
                  },
            )}
          />
          <div key={key} className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="sort" className="text-sm font-medium text-muted">
                {t.enclosures.sort}
              </label>
              <select
                id="sort"
                name="sort"
                defaultValue={sort}
                onChange={submit}
                className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40 md:w-44"
              >
                {ENCLOSURE_SORTS.map((value) => (
                  <option key={value} value={value}>
                    {sortLabels[value]}
                  </option>
                ))}
              </select>
            </div>
            {canFilterMaintenance && (
              <label className="flex items-center gap-2 py-2 text-sm font-medium text-foreground">
                <input type="checkbox" name="maint" value="open" defaultChecked={maintOpen} onChange={submit} className="h-4 w-4 accent-primary" />
                {t.enclosures.hasOpenMaintenance}
              </label>
            )}
          </div>
        </AdvancedFilters>
      </form>
      <FilterTags label={t.common.showing} tags={tags} />
    </div>
  );
}
