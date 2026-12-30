/**
 * The six subject hubs and their two sub-hubs, DERIVED from the route registry (#nvsix t2,
 * docs/decisions/2026-12-23-six-subject-hubs.md). A page's `hub` names its home hub (and `sub`, the sub-hub it sits in);
 * a tile's sentence is the one the page already had on its old landing. LAYOUT ONLY: whether a tile is drawn is the login's
 * own cards (canOpen), exactly as the old landings asked. A sub-hub is a tile on its parent hub and never has a sub-hub of its own.
 */

import type { SectionTile } from "@/components/SectionTiles";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { canOpen, HUBS, ROUTES, routeFor, SUB_HUBS, type HubKey, type HubPlacement, type RouteEntry, type SubHubKey } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";
import { WHO_DOES_WHAT_PATH, opensWhoDoesWhat } from "@/lib/permissions/who-does-what";
import { SECTION_ICONS } from "@/components/hub-icons";
import { EMPTY_LAYOUT, type NavLayout } from "@/lib/menu/nav-layout";
import { isNewPage } from "@/lib/menu/new-pages";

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
  // One supplier's page. Its bare address only forwards to the list, and drawing it hid the list's own tile and sentence.
  "/suppliers",
]);

type Placed = { route: RouteEntry; at: number; sub?: SubHubKey; hub: HubKey; own: boolean };

/** Where a login's layout puts a moved page's original, and how far down a replica sits: after every page the registry places. */
const LATE = 10000;

/**
 * Every placement the menu draws for this login. With no layout (or an empty one) it is exactly the registry's. A moved page's
 * home placement moves to the chosen hub (top level of that hub, after its own pages); a replica is one more placement of the same
 * route, so it opens the same page and cannot drift. Rows for pages the login's cards do not open are dropped later, by opens().
 */
function placements(layout: NavLayout = EMPTY_LAYOUT): Placed[] {
  return ROUTES.flatMap((route) => {
    const own = [...(route.hub ? [route.hub] : []), ...(route.alsoHubs ?? [])];
    const moved = layout.moved[route.path];
    const list: HubPlacement[] = own.map((p, i) => (i === 0 && moved ? { hub: moved, at: LATE } : p));
    const replicas: HubPlacement[] = (layout.replicas[route.path] ?? []).map((hub, i) => ({ hub, at: LATE + 1 + i }));
    // `own`: a place the registry gave it. A moved or copied one is the person's own choice.
    return [...list.map((p) => ({ p, own: !(moved && p.at === LATE) })), ...replicas.map((p) => ({ p, own: false }))].map(({ p, own }) => ({ route, at: p.at, sub: p.sub, hub: p.hub, own }));
  });
}

/** Each page's default home hub, by path: what the layout editor starts from. */
export function defaultHomes(): Record<string, HubKey> {
  return Object.fromEntries(ROUTES.filter((r) => r.hub).map((r) => [r.path, r.hub!.hub]));
}

function opens(perms: Permissions | null | undefined, route: RouteEntry): boolean {
  return route.path === WHO_DOES_WHAT_PATH ? opensWhoDoesWhat(perms) : canOpen(perms, route);
}

/** Whether this login reaches the page from another that links to it (#onelk), so its own tile is not drawn. */
function replaced(perms: Permissions | null | undefined, route: RouteEntry): boolean {
  return [route.replacedBy ?? []].flat().some((path) => {
    const other = routeFor(path);
    return !!other && opens(perms, other);
  });
}

/** Whether a hub draws this placement for this login. */
function draws(perms: Permissions | null | undefined, p: Placed): boolean {
  return opens(perms, p.route) && !(p.own && replaced(perms, p.route));
}

/** Whether this login opens at least one page under the hub or sub-hub (what its page asks). */
export function opensAnyInHub(perms: Permissions | null | undefined, key: HubPageKey, layout?: NavLayout): boolean {
  return placements(layout).some((p) => (key in SUB_HUBS ? p.sub === key : p.hub === key) && draws(perms, p));
}

/** A page's tile: the sentence it already had on a landing; a page that never had one is drawn with its label alone. */
function tileOf(route: RouteEntry, t: Dictionary, isNew = false): SectionTile | null {
  const spec = route.tiles?.[0];
  return {
    href: route.path,
    label: (spec?.label ?? route.label)(t),
    description: spec ? spec.description(t) : (t.hubs.notes[route.path] ?? ""),
    icon: spec?.icon ?? route.icon,
    ...(isNew ? { isNew: true } : {}),
    ...(spec?.phoneNote ? { phoneNote: t.largerScreen.tileLabel } : {}),
  };
}

/** The tiles of one hub page: its own pages the login opens, then a tile per sub-hub it opens something in. */
export function hubPageTiles(perms: Permissions | null | undefined, key: HubPageKey, t: Dictionary, layout?: NavLayout, dismissed: readonly string[] = [], now: Date = new Date()): SectionTile[] {
  const isSub = key in SUB_HUBS;
  const mine = placements(layout)
    .filter((p) => (isSub ? p.sub === key : p.hub === key && !p.sub))
    // A page with no sentence of its own is still a tile (label only) unless it is a sub-page reached from its parent page.
    .filter((p) => isSub || p.route.tiles?.length || !SUB_PAGES.has(p.route.path))
    .filter((p) => draws(perms, p))
    .sort((a, b) => a.at - b.at);
  const seen = new Set<string>();
  const tiles: SectionTile[] = [];
  for (const p of mine) {
    const tile = tileOf(p.route, t, isNewPage(p.route, layout ?? EMPTY_LAYOUT, dismissed, now));
    if (!tile || seen.has(tile.label)) continue;
    seen.add(tile.label);
    tiles.push(tile);
  }
  if (!isSub) {
    for (const sub of Object.keys(SUB_HUBS) as SubHubKey[]) {
      if (SUB_HUBS[sub] === key && opensAnyInHub(perms, sub, layout)) {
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

/** A row of the layout editor. `at` is its place in the box, as hubPageTiles orders it. */
export type EditorItem = { path: string; label: string; at: number };

/**
 * What Menu layout lists (#pgchk, Lutan 2026-12-29: "only show what's under each heading"). `items` are the pages a heading
 * shows and that can be moved; `fixed` are the other cards on a heading (a page also listed there, or a sub-section), which
 * the layout cannot move. A page a heading never draws, or one inside a sub-section, is listed only if this login already
 * moved or copied it, so that can still be undone.
 */
export function layoutEditorRows(perms: Permissions, t: Dictionary, layout: NavLayout) {
  const items: EditorItem[] = [];
  const fixed: (EditorItem & { hub: HubKey })[] = [];
  for (const route of ROUTES) {
    if (!opens(perms, route)) continue;
    const spec = route.tiles?.[0];
    const label = (spec?.label ?? route.label)(t);
    const touched = !!layout.moved[route.path] || !!layout.replicas[route.path];
    const drawn = !!route.tiles?.length || !SUB_PAGES.has(route.path);
    if (route.hub && (touched || (drawn && !route.hub.sub && !replaced(perms, route)))) items.push({ path: route.path, label, at: route.hub.at });
    if (!drawn) continue;
    for (const also of route.alsoHubs ?? []) if (!also.sub) fixed.push({ hub: also.hub, path: route.path, label, at: also.at });
  }
  for (const sub of Object.keys(SUB_HUBS) as SubHubKey[]) {
    if (opensAnyInHub(perms, sub, layout)) fixed.push({ hub: SUB_HUBS[sub], path: `/hub/${sub}`, label: t.hubs[sub].title, at: LATE * 2 });
  }
  return { items, fixed };
}
