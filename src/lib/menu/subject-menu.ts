/**
 * The sidebar's map of every page, grouped by SUBJECT (#mgnav, 2026-12-09), now DERIVED from the route registry
 * (#nvsix t1, docs/decisions/2026-12-22-navigation-two-surfaces.md): each entry names its home hub and any other hub that lists it.
 *
 * LAYOUT ONLY. Whether an entry is drawn is decided by the login's own cards (canOpen on the
 * registry entry), never by this list; a heading with nothing under it is not drawn. No group
 * names a role, so a shelter may call its roles anything and still gets a complete menu.
 * A path in two groups, or a page that sits on two hubs, is deliberate: both entries show.
 */

import { HUBS, ROUTES, type HubKey } from "@/lib/permissions/routes";

export type SubjectGroupKey = HubKey;

export type SubjectGroup = { key: SubjectGroupKey; paths: readonly string[] };

/** Every hub's pages, in order: the registry's `hub` and `alsoHubs`, sorted by position. */
export const SUBJECT_GROUPS: readonly SubjectGroup[] = HUBS.map((key) => ({
  key,
  paths: ROUTES.flatMap((r) =>
    [...(r.hub ? [r.hub] : []), ...(r.alsoHubs ?? [])].filter((p) => p.hub === key).map((p) => ({ path: r.path, at: p.at })),
  )
    .sort((a, b) => a.at - b.at)
    .map((x) => x.path),
}));

/**
 * What a login's menu draws: per group, the paths it may open, in order. `labelOf` gives a path's
 * label so two entries that read the same (a page on both hubs) draw once, for whichever copy
 * the login can open. Empty groups are left out.
 */
export function subjectMenuFor(
  opens: (path: string) => boolean,
  labelOf: (path: string) => string,
): { key: SubjectGroupKey; paths: string[] }[] {
  return SUBJECT_GROUPS.flatMap((g) => {
    const seen = new Set<string>();
    const paths = g.paths.filter((p) => {
      if (!opens(p)) return false;
      const label = labelOf(p);
      if (seen.has(label)) return false;
      seen.add(label);
      return true;
    });
    return paths.length > 0 ? [{ key: g.key, paths }] : [];
  });
}
