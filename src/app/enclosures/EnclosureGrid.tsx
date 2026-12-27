"use client";

import Link from "@/components/Link";
import { CopyTagLink } from "@/components/CopyTagLink";
import { ENCLOSURE_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { placeName } from "@/lib/enclosures/names";
import { occupancyTotals, type OccupancyTotals } from "@/lib/enclosures/occupancy";
import { enclosureTagPath } from "@/lib/tags/links";
import { OccupancyIndicator } from "./OccupancyIndicator";
import { ZoneName } from "@/components/ZoneName";
import { labelIn, type Labels } from "@/lib/i18n/labels";

export type EnclosureSummary = {
  id: string;
  name: string;
  labels: Labels;
  /** enclosures.description (0606): shown after the name where there is room, never on the tag. */
  description?: string | null;
  short_code: string;
  capacity: number | null;
  notes: string | null;
  zone_id: string;
  zone_name: string;
  zone_labels: Labels;
  zone_internal: boolean;
  /** zones.colour (0162): the dot beside the zone's name. */
  zone_colour: string | null;
  /** A Lifecycle status bucket (Hospital, Fostered…), not a kennel. */
  is_system: boolean;
  resident_count: number;
  /** Maintenance jobs on this enclosure that aren't Completed. */
  open_jobs: number;
  /** Names of the residents here on a special diet (src/lib/diets/special.ts). */
  special_diet_residents: string[];
};

export type ZoneGroup = {
  id: string;
  name: string;
  labels: Labels;
  internal: boolean;
  colour: string | null;
  enclosures: EnclosureSummary[];
  /** Every enclosure in the zone, before the filters; the heading says so when fewer are shown. */
  total_enclosures: number;
  /** Open jobs logged against the whole zone rather than one enclosure. */
  zone_wide_jobs: number;
};

function EnclosureCard({
  enclosure,
  tagOrigin,
  showZone = false,
  showCounts,
}: {
  enclosure: EnclosureSummary;
  tagOrigin: string | null;
  /** False for a login that reads no resident: a count of 0 would say nobody is there when it means not allowed. */
  showCounts: boolean;
  /** In the flat grid there is no zone heading, so the card names its zone, dot and all. */
  showZone?: boolean;
}) {
  const { t, locale } = useI18n();
  const name = placeName(locale, enclosure.name, labelIn(enclosure.labels, "name", locale));
  const description = (locale === "th" ? labelIn(enclosure.labels, "description", locale) : null) || enclosure.description;
  const special = enclosure.special_diet_residents;
  // The whole card opens the enclosure, via the name link's ::after
  // stretched over it; the copy button sits above that layer so a
  // batch of QR codes can be programmed straight off this page.
  return (
    <div className="relative flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 transition hover:bg-surface-hover">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ENCLOSURE_ICONS.enclosure
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-muted"
          />
          <Link
            href={`/enclosures/${enclosure.id}`}
            className="break-words font-medium text-foreground after:absolute after:inset-0 after:content-[''] sm:truncate"
          >
            {description ? `${name} - ${description}` : name}
          </Link>
        </div>
        {/* The zone is the section heading already; the corner says what
            needs fixing here instead. Status buckets have nothing to fix
            and no door for a QR code. */}
        {!enclosure.is_system && (
          <span className="flex shrink-0 items-center gap-1">
            {/* Only when there is work open, and then just the spanner and the
                number (Lutan, 2026-10-08); the label says what the number is now
                the word has gone. The copy link stays at the right edge either way. */}
            {enclosure.open_jobs > 0 && (
              <span
                title={t.enclosures.openJobsTitle(enclosure.open_jobs)}
                aria-label={t.enclosures.openJobsTitle(enclosure.open_jobs)}
                role="img"
                className="flex items-center gap-1 text-xs font-medium text-foreground"
              >
                <ENCLOSURE_ICONS.maintenance aria-hidden="true" className="h-3.5 w-3.5" />
                <span aria-hidden="true">{enclosure.open_jobs}</span>
              </span>
            )}
            <span className="relative z-10 -my-1">
              <CopyTagLink
                path={enclosureTagPath(enclosure.short_code)}
                origin={tagOrigin}
                name={name}
              />
            </span>
          </span>
        )}
      </div>
      {showZone && !enclosure.is_system && (
        <ZoneName
          name={placeName(locale, enclosure.zone_name, labelIn(enclosure.zone_labels, "name", locale))}
          colour={enclosure.zone_colour}
          className="-mt-2 text-xs text-muted"
        />
      )}
      {showCounts && (
        <OccupancyIndicator
          count={enclosure.resident_count}
          capacity={enclosure.capacity}
        />
      )}
      {/* An icon and words, not a colour: the card's colour is capacity.
          <details> so a tap shows the names as well as a hover; it sits
          above the stretched link so the tap opens it instead. */}
      {special.length > 0 && (
        <details className="relative z-10 self-start text-xs">
          <summary
            title={t.enclosures.specialDietsTitle(special.join(", "))}
            className="flex cursor-pointer list-none items-center gap-1 font-medium text-foreground hover:underline [&::-webkit-details-marker]:hidden"
          >
            <ENCLOSURE_ICONS.specialDiet aria-hidden="true" className="h-3.5 w-3.5" />
            {t.enclosures.specialDiets(special.length)}
          </summary>
          <ul className="mt-1 flex flex-col gap-0.5 pl-5 text-muted">
            {special.map((resident, i) => (
              <li key={i}>{resident}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** "12 enclosures · 56 residents · 3 spaces free (2 enclosures have no capacity set)". */
function TotalsText({ totals, showCounts }: { totals: OccupancyTotals; showCounts: boolean }) {
  const { t } = useI18n();
  if (!showCounts) return <>{t.enclosures.enclosuresCount(totals.enclosures)}</>;
  return (
    <>
      {t.enclosures.enclosuresCount(totals.enclosures)}
      {" · "}
      {t.enclosures.residentsCount(totals.residents)}
      {" · "}
      {t.enclosures.spacesFree(totals.spacesFree)}
      {totals.noCapacity > 0 && ` (${t.enclosures.noCapacityCount(totals.noCapacity)})`}
    </>
  );
}

/**
 * Enclosure cards, either grouped under zone headings (the default zone →
 * enclosure drill-down) or as one flat grid when sorted by name/occupancy.
 */
export function EnclosureGrid({
  pinned,
  groups,
  flat,
  tagOrigin,
  showCounts,
  canOpenMaintenance = false,
}: {
  /** maintenance.jobs read: the zone-wide jobs link (/maintenance asks it). Defaults to false. */
  canOpenMaintenance?: boolean;
  /** Whether this login reads any resident (resident.record or resident.who_and_where). Without it the figures are left out. */
  showCounts: boolean;
  /** Lifecycle status buckets, shown first without a heading. */
  pinned: EnclosureSummary[];
  groups: ZoneGroup[];
  /** When set, render the enclosures as one list instead of per-zone sections. */
  flat?: EnclosureSummary[];
  /** Origin for each card's QR-code link (src/lib/tags/origin.ts). */
  tagOrigin: string | null;
}) {
  const { t, locale } = useI18n();

  const total =
    pinned.length + (flat ? flat.length : groups.reduce((n, g) => n + g.enclosures.length, 0));
  if (total === 0) {
    return (
      <p className="rounded border border-border px-4 py-6 text-center text-sm text-muted">
        {t.enclosures.noMatches}
      </p>
    );
  }

  // Figures describe what is shown: filters narrow them, and the zone line says so.
  const physical = flat ?? groups.flatMap((g) => g.enclosures);
  const allTotals = (
    <p className="text-sm text-muted" data-testid="all-zones-summary">
      <span className="font-medium text-foreground">{t.enclosures.allZones}</span>
      {": "}
      <TotalsText totals={occupancyTotals(physical)} showCounts={showCounts} />
    </p>
  );

  const pinnedGrid = pinned.length > 0 && (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {pinned.map((enclosure) => (
        <EnclosureCard key={enclosure.id} enclosure={enclosure} tagOrigin={tagOrigin} showCounts={showCounts} />
      ))}
    </div>
  );

  if (flat) {
    return (
      <div className="flex flex-col gap-6">
        {pinnedGrid}
        {allTotals}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {flat.map((enclosure) => (
            <EnclosureCard key={enclosure.id} enclosure={enclosure} tagOrigin={tagOrigin} showZone showCounts={showCounts} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {pinnedGrid}
      {allTotals}
      {groups.map((zone) => (
        <section key={zone.id} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold text-foreground">
              <ZoneName name={placeName(locale, zone.name, labelIn(zone.labels, "name", locale))} colour={zone.colour} />
            </h2>
            <p
              className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted"
              data-testid="zone-summary"
            >
              <span>
                {zone.internal ? t.enclosures.hub.internal : t.enclosures.hub.external}
                {" · "}
                <TotalsText totals={occupancyTotals(zone.enclosures)} showCounts={showCounts} />
                {zone.enclosures.length < zone.total_enclosures &&
                  ` · ${t.enclosures.showingOf(zone.enclosures.length, zone.total_enclosures)}`}
              </span>
              {zone.zone_wide_jobs > 0 && canOpenMaintenance && (
                <Link
                  href={`/maintenance?zone=${zone.id}`}
                  className="flex items-center gap-1 font-medium text-foreground hover:underline"
                >
                  <ENCLOSURE_ICONS.maintenance aria-hidden="true" className="h-3.5 w-3.5" />
                  {t.enclosures.zoneWideJobs(zone.zone_wide_jobs)}
                </Link>
              )}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {zone.enclosures.map((enclosure) => (
              <EnclosureCard key={enclosure.id} enclosure={enclosure} tagOrigin={tagOrigin} showCounts={showCounts} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
