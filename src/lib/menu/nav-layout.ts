/**
 * A login's own arrangement of the navigation hubs (#nvsix t7, docs/decisions/2026-12-23-personal-nav-layout.md).
 * LAYOUT ONLY: it never grants or hides access. Whether a page is drawn is still the login's own cards, asked at render.
 *
 * The model, and why "every original is in exactly one box" holds by construction:
 *  - `moved[route]` says which hub a page's ONE original sits in instead of its default. At most one entry per page, a
 *    value that is a hub: the page is in exactly one original box whether or not it has an entry.
 *  - `replicas[route]` lists further hubs the same page also appears in. Never the page's own home hub, never twice.
 *  - Move changes only `moved`. Replicate adds to `replicas`. Delete removes from `replicas` and can never touch `moved`.
 *    So no sequence of the three can leave an original in zero boxes or two.
 */

import { HUBS, type HubKey } from "@/lib/permissions/routes";

export type NavLayout = { moved: Record<string, HubKey>; replicas: Record<string, HubKey[]> };

export const EMPTY_LAYOUT: NavLayout = { moved: {}, replicas: {} };

/** A page's default home hub, by path. */
export type Defaults = Readonly<Record<string, HubKey>>;

export const isHub = (h: unknown): h is HubKey => typeof h === "string" && (HUBS as readonly string[]).includes(h);

export function homeOf(layout: NavLayout, defaults: Defaults, route: string): HubKey | undefined {
  return layout.moved[route] ?? defaults[route];
}

/** Every box a page appears in: its home, then its replicas. */
export function boxesOf(layout: NavLayout, defaults: Defaults, route: string): HubKey[] {
  const home = homeOf(layout, defaults, route);
  return home ? [home, ...(layout.replicas[route] ?? [])] : [];
}

function clone(l: NavLayout): NavLayout {
  return { moved: { ...l.moved }, replicas: Object.fromEntries(Object.entries(l.replicas).map(([k, v]) => [k, [...v]])) };
}

/** Drag the original into another box. A replica already in that box is absorbed (the box would hold the page twice). */
export function moveItem(layout: NavLayout, defaults: Defaults, route: string, to: HubKey): NavLayout {
  if (!defaults[route] || !isHub(to)) return layout;
  const next = clone(layout);
  if (to === defaults[route]) delete next.moved[route];
  else next.moved[route] = to;
  const rest = (next.replicas[route] ?? []).filter((h) => h !== to);
  if (rest.length) next.replicas[route] = rest;
  else delete next.replicas[route];
  return next;
}

/** Put the same page in one more box. Refused (unchanged) for the page's own home box or a box that already has it. */
export function replicateItem(layout: NavLayout, defaults: Defaults, route: string, to: HubKey): NavLayout {
  if (!defaults[route] || !isHub(to) || boxesOf(layout, defaults, route).includes(to)) return layout;
  const next = clone(layout);
  next.replicas[route] = [...(next.replicas[route] ?? []), to];
  return next;
}

/** Delete works on a replica only. Asked of the original's box (or any box with no replica) it changes nothing. */
export function deleteReplica(layout: NavLayout, route: string, from: HubKey): NavLayout {
  if (!(layout.replicas[route] ?? []).includes(from)) return layout;
  const next = clone(layout);
  const rest = next.replicas[route].filter((h) => h !== from);
  if (rest.length) next.replicas[route] = rest;
  else delete next.replicas[route];
  return next;
}

export type LayoutRow = { route: string; hub: string; is_replica: boolean };

/** Rows from the table to a layout. A row that names an unknown page or hub, or breaks the one-original rule, is ignored. */
export function layoutFromRows(rows: readonly LayoutRow[], defaults: Defaults): NavLayout {
  let layout: NavLayout = clone(EMPTY_LAYOUT);
  for (const r of rows.filter((x) => !x.is_replica)) {
    if (defaults[r.route] && isHub(r.hub)) layout = moveItem(layout, defaults, r.route, r.hub);
  }
  for (const r of rows.filter((x) => x.is_replica)) {
    if (defaults[r.route] && isHub(r.hub)) layout = replicateItem(layout, defaults, r.route, r.hub);
  }
  return layout;
}

/** A layout to the rows that hold it: an original row only where the page is not in its default hub. */
export function rowsFromLayout(layout: NavLayout): LayoutRow[] {
  return [
    ...Object.entries(layout.moved).map(([route, hub]) => ({ route, hub, is_replica: false })),
    ...Object.entries(layout.replicas).flatMap(([route, hubs]) => hubs.map((hub) => ({ route, hub, is_replica: true }))),
  ];
}

export const isEmptyLayout = (l: NavLayout) => Object.keys(l.moved).length === 0 && Object.keys(l.replicas).length === 0;
