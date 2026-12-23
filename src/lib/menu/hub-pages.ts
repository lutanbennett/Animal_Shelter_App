/**
 * The six subject hubs and their two sub-hubs, DERIVED from the route registry (#nvsix t2,
 * docs/decisions/2026-12-23-six-subject-hubs.md). A page's `hub` names its home hub (and `sub`, the sub-hub it sits in);
 * a tile's sentence is the one the page already had on its old landing. LAYOUT ONLY: whether a tile is drawn is the login's
 * own cards (canOpen), exactly as the old landings asked. A sub-hub is a tile on its parent hub and never has a sub-hub of its own.
 */

import type { SectionTile } from "@/components/SectionTiles";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { canOpen, HUBS, ROUTES, SUB_HUBS, type HubKey, type RouteEntry, type SubHubKey } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";
import { WHO_DOES_WHAT_PATH, opensWhoDoesWhat } from "@/lib/permissions/who-does-what";
import { SECTION_ICONS } from "@/components/hub-icons";

export type HubPageKey = HubKey | SubHubKey;

export const HUB_PAGE_KEYS: readonly HubPageKey[] = [...HUBS, ...(Object.keys(SUB_HUBS) as SubHubKey[])];

export function isHubPageKey(k: string): k is HubPageKey {
  return (HUB_PAGE_KEYS as readonly string[]).includes(k);
}

/** The parent hub of a sub-hub, or undefined for a top hub. */
export function parentOf(key: HubPageKey): HubKey | undefined {
  return key in SUB_HUBS ? SUB_HUBS[key as SubHubKey] : undefined;
}

/** Pages reached from another page of the same subject, so a hub does not draw them (the sidebar still lists them). */
const SUB_PAGES: ReadonlySet<string> = new Set([
  "/bills/new", "/bills/settings", "/bills/import", "/bills/utilities", "/bills/vet-costs",
  "/enclosures/playing-cards", "/management/suppliers/remembered-names",
]);

type Placed = { route: RouteEntry; at: number; sub?: SubHubKey; hub: HubKey };

function placements(): Placed[] {
  return ROUTES.flatMap((route) =>
    [...(route.hub ? [route.hub] : []), ...(route.alsoHubs ?? [])].map((p) => ({ route, at: p.at, sub: p.sub, hub: p.hub })),
  );
}

function opens(perms: Permissions | null | undefined, route: RouteEntry): boolean {
  return route.path === WHO_DOES_WHAT_PATH ? opensWhoDoesWhat(perms) : canOpen(perms, route);
}

/** Whether this login opens at least one page under the hub or sub-hub (what its page asks). */
export function opensAnyInHub(perms: Permissions | null | undefined, key: HubPageKey): boolean {
  return placements().some((p) => (key in SUB_HUBS ? p.sub === key : p.hub === key) && opens(perms, p.route));
}

/** A page's tile: the sentence it already had on a landing; a page that never had one is drawn with its label alone. */
function tileOf(route: RouteEntry, t: Dictionary): SectionTile | null {
  const spec = route.tiles?.[0];
  return {
    href: route.path,
    label: (spec?.label ?? route.label)(t),
    description: spec ? spec.description(t) : (t.hubs.notes[route.path] ?? ""),
    icon: spec?.icon ?? route.icon,
    ...(spec?.phoneNote ? { phoneNote: t.largerScreen.tileLabel } : {}),
  };
}

/** The tiles of one hub page: its own pages the login opens, then a tile per sub-hub it opens something in. */
export function hubPageTiles(perms: Permissions | null | undefined, key: HubPageKey, t: Dictionary): SectionTile[] {
  const isSub = key in SUB_HUBS;
  const mine = placements()
    .filter((p) => (isSub ? p.sub === key : p.hub === key && !p.sub))
    // A page with no sentence of its own is still a tile (label only) unless it is a sub-page reached from its parent page.
    .filter((p) => isSub || p.route.tiles?.length || !SUB_PAGES.has(p.route.path))
    .filter((p) => opens(perms, p.route))
    .sort((a, b) => a.at - b.at);
  const seen = new Set<string>();
  const tiles: SectionTile[] = [];
  for (const p of mine) {
    const tile = tileOf(p.route, t);
    if (!tile || seen.has(tile.label)) continue;
    seen.add(tile.label);
    tiles.push(tile);
  }
  if (!isSub) {
    for (const sub of Object.keys(SUB_HUBS) as SubHubKey[]) {
      if (SUB_HUBS[sub] === key && opensAnyInHub(perms, sub)) {
        tiles.push({
          href: `/hub/${sub}`,
          label: t.hubs[sub].title,
          description: t.hubs[sub].subtitle,
          icon: sub === "medical" ? SECTION_ICONS["clinic-visits"] : SECTION_ICONS.housing,
        });
      }
    }
  }
  return tiles;
}
