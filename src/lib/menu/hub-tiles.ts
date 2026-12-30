/**
 * The tiles of a landing page (Operations, Management, Settings), DERIVED from the route registry (#nvsix t1): each entry's `tiles`
 * names the section it is a tile on, its position, heading and sentence. LAYOUT ONLY: whether a tile is drawn is the login's own cards
 * (canOpen), exactly as each page asked before.
 */

import type { SectionTile } from "@/components/SectionTiles";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { canOpen, replacedByWaiting, ROUTES, type Section } from "@/lib/permissions/routes";
import type { Permissions } from "@/lib/permissions/can";
import { WHO_DOES_WHAT_PATH, opensWhoDoesWhat } from "@/lib/permissions/who-does-what";

export function hubTiles(perms: Permissions | null | undefined, section: Section, t: Dictionary): SectionTile[] {
  return ROUTES.flatMap((route) => (route.tiles ?? []).filter((x) => x.section === section).map((spec) => ({ route, spec })))
    .sort((a, b) => a.spec.at - b.spec.at)
    // Who does what opens on the roles.view activity (the Who does what card), asked through its own function.
    .filter(({ route }) => (route.path === WHO_DOES_WHAT_PATH ? opensWhoDoesWhat(perms) : canOpen(perms, route)))
    .filter(({ route }) => !replacedByWaiting(perms, route.path))
    .map(({ route, spec }) => ({
      href: route.path,
      label: (spec.label ?? route.label)(t),
      description: spec.description(t),
      icon: spec.icon ?? route.icon,
      ...(spec.phoneNote ? { phoneNote: t.largerScreen.tileLabel } : {}),
      group: spec.group(t),
    }));
}
