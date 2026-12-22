import { Suspense } from "react";
import Link from "next/link";
import { Activity, CalendarClock, Grid3x3, History, LogIn } from "lucide-react";
import { PinnedAndRecent } from "./PinnedAndRecent";
import { DriveStatus } from "./DriveStatus";
import { CalendarStatus } from "./CalendarStatus";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { WHO_DOES_WHAT_PATH, opensWhoDoesWhat } from "@/lib/permissions/who-does-what";
import { requireAnyPageIn } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { SectionTiles, type SectionTile } from "@/components/SectionTiles";
import {
  ENCLOSURE_ICONS,
  NAV_ICONS,
  SECTION_ICONS,
} from "@/components/hub-icons";

/**
 * Settings → its landing page: a tile per admin page. "Settings" is the
 * menu's name for /admin since 2026-09-23; the URL and the admin role kept
 * theirs. The sidebar lists only Settings itself, so this grid is the menu
 * for everything under it, grouped by subject (a group is a heading only;
 * what shows is decided by the filter below).
 *
 * Security is also pinned to the bottom of the sidebar (2026-09-22), but it
 * is still admin configuration and belongs on this page too — its tile
 * says where else to find it. Every page
 * listed asks its own activity (the route registry), and the grid shows only
 * the tiles this person may open; Security is the one that is an Admin rule
 * rather than an activity. The page opens for whoever can open one of them,
 * which today is Admin alone.
 */
export default async function AdminPage() {
  const { perms } = await requireAnyPageIn("settings");
  const { t } = await getT();
  const groups = t.admin.landing.groups;
  const allTiles: SectionTile[] = [
    {
      href: "/admin/enclosures",
      label: t.nav.enclosures,
      description: t.admin.landing.tiles.enclosures,
      icon: ENCLOSURE_ICONS.enclosure,
      phoneNote: t.largerScreen.tileLabel,
      group: groups.facility,
    },
    {
      href: "/admin/zones",
      label: t.nav.zones,
      description: t.admin.landing.tiles.zones,
      icon: ENCLOSURE_ICONS.zone,
      phoneNote: t.largerScreen.tileLabel,
      group: groups.facility,
    },
    {
      href: "/admin/facility-map",
      label: t.nav.facilityMap,
      description: t.admin.landing.tiles.facilityMap,
      icon: ENCLOSURE_ICONS.map,
      phoneNote: t.largerScreen.tileLabel,
      group: groups.facility,
    },
    {
      href: "/admin/immunization-types",
      label: t.nav.immunizationTypes,
      description: t.admin.landing.tiles.immunizationTypes,
      icon: SECTION_ICONS.immunizations,
      phoneNote: t.largerScreen.tileLabel,
      group: groups.medical,
    },
    {
      href: "/admin/procedure-types",
      label: t.nav.procedureTypes,
      description: t.admin.landing.tiles.procedureTypes,
      icon: SECTION_ICONS.procedures,
      group: groups.medical,
    },
    {
      href: "/admin/blood-test-types",
      label: t.nav.bloodTestTypes,
      description: t.admin.landing.tiles.bloodTestTypes,
      icon: SECTION_ICONS["blood-tests"],
      group: groups.medical,
    },
    {
      href: "/admin/medications",
      label: t.nav.medications,
      description: t.admin.landing.tiles.medications,
      icon: SECTION_ICONS.prescriptions,
      phoneNote: t.largerScreen.tileLabel,
      group: groups.medical,
    },
    {
      href: "/admin/diets",
      label: t.nav.diets,
      description: t.admin.landing.tiles.diets,
      icon: SECTION_ICONS.diet,
      phoneNote: t.largerScreen.tileLabel,
      group: groups.medical,
    },
    {
      href: "/admin/units",
      label: t.nav.units,
      description: t.admin.landing.tiles.units,
      icon: SECTION_ICONS.diet,
      phoneNote: t.largerScreen.tileLabel,
      group: groups.medical,
    },
    {
      href: "/admin/stocktaking",
      label: t.nav.stocktaking,
      description: t.admin.landing.tiles.stocktaking,
      icon: SECTION_ICONS.diet,
      group: groups.daily,
    },
    {
      href: "/admin/intake-date",
      label: t.nav.intakeDate,
      description: t.admin.landing.tiles.intakeDate,
      icon: CalendarClock,
      phoneNote: t.largerScreen.tileLabel,
      group: groups.daily,
    },
    {
      href: "/admin/status",
      label: t.nav.systemStatus,
      description: t.admin.landing.tiles.systemStatus,
      icon: Activity,
      group: groups.system,
    },
    {
      href: "/admin/recent-changes",
      label: t.nav.recentChanges,
      description: t.admin.landing.tiles.recentChanges,
      icon: History,
      group: groups.system,
    },
    {
      href: "/admin/held-files",
      label: t.nav.heldFiles,
      description: t.admin.landing.tiles.heldFiles,
      icon: Activity,
      group: groups.system,
    },
    {
      href: "/admin/google-connection",
      label: t.nav.googleConnection,
      description: t.admin.landing.tiles.googleConnection,
      icon: Activity,
      group: groups.system,
    },
    {
      href: "/admin/security",
      label: t.nav.security,
      description: t.admin.landing.tiles.security,
      icon: NAV_ICONS.security,
      group: groups.system,
    },
    {
      href: WHO_DOES_WHAT_PATH,
      label: t.nav.whoDoesWhat,
      description: t.admin.landing.tiles.whoDoesWhat,
      icon: Grid3x3,
      group: groups.system,
    },
    {
      href: "/admin/sign-in-buttons",
      label: t.nav.signInButtons,
      description: t.admin.landing.tiles.signInButtons,
      icon: LogIn,
      group: groups.system,
    },
    {
      href: "/admin/assistant",
      label: t.nav.assistantLog,
      description: t.admin.landing.tiles.assistantLog,
      icon: Activity,
      group: groups.system,
    },
  ];
  const tiles = allTiles.filter((tile) => {
    if (tile.href === "/admin/security" || tile.href === "/admin/google-connection" || tile.href === "/admin/held-files" || tile.href === "/admin/stocktaking" || tile.href === "/admin/assistant" || tile.href === "/admin/recent-changes") return perms.isAdmin;
    if (tile.href === WHO_DOES_WHAT_PATH) return opensWhoDoesWhat(perms);
    const route = routeFor(tile.href);
    return !!route && canOpen(perms, route);
  });

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.admin.landing.title}
        </h1>
        <p className="text-sm text-muted">{t.admin.landing.subtitle}</p>
      </div>

      <Link href="/admin/setup" className="self-start rounded border border-primary px-3 py-2 text-sm font-medium text-primary">
        {t.admin.setup.settingsLink}
      </Link>

      {perms?.isAdmin && (
        <Suspense fallback={<p className="text-sm text-muted">{t.admin.landing.drive.checking}</p>}>
          <DriveStatus connectHref="/admin/google-connection" />
        </Suspense>
      )}

      {perms?.isAdmin && (
        <Suspense fallback={null}>
          <CalendarStatus />
        </Suspense>
      )}

      {perms.isAdmin && <PinnedAndRecent perms={perms} />}

      <SectionTiles tiles={tiles} />
    </main>
  );
}
