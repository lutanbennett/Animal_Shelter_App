import { Suspense } from "react";
import Link from "next/link";
import { PinnedAndRecent } from "./PinnedAndRecent";
import { WaitingOnHome } from "./WaitingOnHome";
import { DriveStatus } from "./DriveStatus";
import { CalendarStatus } from "./CalendarStatus";
import { requireAnyPageIn } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { hubTiles } from "@/lib/menu/hub-tiles";
import { SectionTiles } from "@/components/SectionTiles";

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
  // Which pages are tiles, their groups and sentences come from the route registry (src/lib/menu/hub-tiles.ts); the cards decide which show.
  const tiles = hubTiles(perms, "settings", t);
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.admin.landing.title}
        </h1>
        <p className="text-sm text-muted">{t.admin.landing.subtitle}</p>
      </div>

      {perms?.isAdmin && (
        <Link href="/admin/setup" className="self-start rounded border border-primary px-3 py-2 text-sm font-medium text-primary">
          {t.admin.setup.settingsLink}
        </Link>
      )}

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

      <Suspense fallback={null}>
        <WaitingOnHome perms={perms} />
      </Suspense>

      <SectionTiles tiles={tiles} />
    </main>
  );
}
