import { CalendarClock, Coins, Globe, Truck, Scissors, HandHeart, PartyPopper, Grid3x3, HandCoins, HeartHandshake, LayoutDashboard, Languages, Scale, ShoppingCart, ShoppingBag, Laugh, Film, FileText, ShieldCheck, BadgeCheck } from "lucide-react";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { WHO_DOES_WHAT_PATH, opensWhoDoesWhat } from "@/lib/permissions/who-does-what";
import { requireAnyPageIn } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { hubTiles } from "@/lib/menu/hub-tiles";
import { SectionTiles, type SectionTile } from "@/components/SectionTiles";
import { landingGroupTiles, leadWith } from "@/lib/home/landing";
import { CONTACT_ICONS, NAV_ICONS, SECTION_ICONS, CLINIC_ICONS } from "@/components/hub-icons";

/**
 * Management → the group's own landing page: a tile per page the route registry
 * puts in the Management section (sectionOf), which includes /admin/website. The menus have grown past the point
 * where a nested accordion is a comfortable way in (user, 2026-09-23), so
 * the group label now opens this instead of redirecting to the dashboard.
 *
 * The grid is filtered by the same question each page's own guard asks (the
 * route registry), so a person sees only the tiles they can open, and the
 * page itself opens for whoever can open at least one of them.
 */
export default async function ManagementPage() {
  const { perms } = await requireAnyPageIn("management");
  const { t } = await getT();

  // Which pages are tiles, their groups and sentences come from the route registry (src/lib/menu/hub-tiles.ts); the cards decide which show.
  const listed = hubTiles(perms, "management", t);
  // The role's Management group leads, in its order (src/lib/home/landing.ts); the rest of the list follows.
  const led = leadWith<SectionTile>(listed, await landingGroupTiles(perms, "management", t), (x) => ({ href: x.href, label: x.label, description: "", icon: x.icon }));
  // A led tile this page does not list has no subject heading: keep it at the top, not under someone else's heading.
  const tiles = [...led.filter((x) => !x.group), ...led.filter((x) => x.group)];

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.management.landing.title}
        </h1>
        <p className="text-sm text-muted">{t.management.landing.subtitle}</p>
      </div>

      <SectionTiles tiles={tiles} />
    </main>
  );
}
