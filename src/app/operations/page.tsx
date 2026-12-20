import { canOpen, routeFor } from "@/lib/permissions/routes";
import { requireAnyPageIn } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { SectionTiles, type SectionTile } from "@/components/SectionTiles";
import { landingGroupTiles, leadWith } from "@/lib/home/landing";

/**
 * Operations → its landing page: a tile per page of daily work
 * (docs/decisions/2026-10-07-management-settings-split.md, agreed with Lutan 2026-10-08).
 *
 * Only the medication list lives under /operations. The rest keep the addresses the manual,
 * notifications, email and home tiles link to, and moved here only in the menu; the route
 * registry's `section` says so, and is what this page's guard and the sidebar entry ask.
 *
 * Gated per tile by each page's own activity, like Management's tiles: moving a page here changed
 * nobody's access. It opens for anyone who can open one tile, so staff and volunteers, who never
 * had Management or Settings, have this section in their menu.
 */
type Group = keyof Dictionary["operations"]["landing"]["groups"];

const TILES: { href: string; group: Group; description: (t: Dictionary) => string }[] = [
  { href: "/enclosures", group: "place", description: (t) => t.operations.landing.tiles.enclosures },
  { href: "/operations/medication-list", group: "today", description: (t) => t.operations.landing.tiles.medicationList },
  { href: "/operations/feeding-list", group: "today", description: (t) => t.operations.landing.tiles.feedingList },
  { href: "/maintenance", group: "place", description: (t) => t.operations.landing.tiles.maintenance },
  { href: "/stocktake", group: "place", description: (t) => t.operations.landing.tiles.stocktake },
  { href: "/deliveries", group: "place", description: (t) => t.operations.landing.tiles.deliveries },
  { href: "/projects", group: "out", description: (t) => t.operations.landing.tiles.projects },
  { href: "/outreach", group: "out", description: (t) => t.operations.landing.tiles.outreach },
  { href: "/upcoming-visits", group: "today", description: (t) => t.operations.landing.tiles.vetVisits },
  { href: "/clinics", group: "today", description: (t) => t.operations.landing.tiles.vets },
  { href: "/review", group: "today", description: (t) => t.operations.landing.tiles.review },
  { href: "/awaiting-documents", group: "today", description: (t) => t.operations.landing.tiles.awaitingDocuments },
  { href: "/website-updates", group: "other", description: (t) => t.operations.landing.tiles.websiteUpdates },
  { href: "/contacts", group: "other", description: (t) => t.operations.landing.tiles.contacts },
];

export default async function OperationsPage() {
  const { perms } = await requireAnyPageIn("operations");
  const { t } = await getT();

  const listed: SectionTile[] = TILES.flatMap(({ href, group, description }) => {
    const route = routeFor(href);
    return route && canOpen(perms, route)
      ? [{ href, label: route.label(t), description: description(t), icon: route.icon, group: t.operations.landing.groups[group] }]
      : [];
  });
  // The role's Operations group leads, in its order (src/lib/home/landing.ts); the rest of the list follows.
  const led = leadWith<SectionTile>(listed, await landingGroupTiles(perms, "operations", t), (x) => ({ href: x.href, label: x.label, description: "", icon: x.icon }));
  // A led tile this page does not list has no subject heading: keep it at the top, not under someone else's heading.
  const tiles = [...led.filter((x) => !x.group), ...led.filter((x) => x.group)];

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.operations.landing.title}</h1>
        <p className="text-sm text-muted">{t.operations.landing.subtitle}</p>
      </div>

      <SectionTiles tiles={tiles} />
    </main>
  );
}
