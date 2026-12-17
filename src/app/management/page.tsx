import { CalendarClock, Coins, Globe, Truck, Scissors, HandHeart, PartyPopper, Grid3x3, HandCoins, HeartHandshake, LayoutDashboard, Languages, Scale, ShoppingCart, ShoppingBag, Laugh, Film, FileText, ShieldCheck, BadgeCheck } from "lucide-react";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { WHO_DOES_WHAT_PATH, opensWhoDoesWhat } from "@/lib/permissions/who-does-what";
import { requireAnyPageIn } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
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

  const groups = t.management.landing.groups;
  const allTiles: SectionTile[] = [
    {
      href: "/management/dashboard",
      label: t.nav.dashboard,
      description: t.management.landing.tiles.dashboard,
      icon: LayoutDashboard,
      group: groups.running,
    },
    {
      href: "/management/contacts",
      label: t.nav.contacts,
      description: t.management.landing.tiles.contacts,
      icon: CONTACT_ICONS.contact,
      group: groups.people,
    },
    {
      href: "/management/suppliers",
      label: t.nav.suppliers,
      description: t.management.landing.tiles.suppliers,
      icon: Truck,
      group: groups.people,
    },
    {
      href: "/management/shelter-friends",
      label: t.nav.shelterFriends,
      description: t.management.landing.tiles.shelterFriends,
      icon: HeartHandshake,
      group: groups.people,
    },
    {
      href: "/management/donations",
      label: t.nav.donations,
      description: t.management.landing.tiles.donations,
      icon: HandCoins,
      group: groups.money,
    },
    // Keeps its /admin address; the Director runs the website by day as Management (Lutan, 2026-10-08).
    {
      href: "/management/campaigns",
      label: t.nav.appeals,
      description: t.appealsAdmin.landingTile,
      icon: HandHeart,
      group: groups.money,
    },
    {
      href: "/management/events",
      label: t.nav.events,
      description: t.eventsAdmin.landingTile,
      icon: PartyPopper,
      group: groups.money,
    },
    {
      href: "/management/sterilisation-drives",
      label: t.nav.desexingDrives,
      description: t.desexingAdmin.landingTile,
      icon: Scissors,
      group: groups.care,
    },
    {
      href: "/admin/website",
      label: t.nav.website,
      description: t.admin.landing.tiles.website,
      icon: Globe,
      group: groups.publicFace,
    },
    {
      href: "/management/clinics",
      label: t.nav.vets,
      description: t.management.landing.tiles.vets,
      icon: CLINIC_ICONS.clinic,
      group: groups.care,
    },
    {
      href: "/management/medications",
      label: t.nav.medicationStock,
      description: t.management.landing.tiles.medications,
      icon: SECTION_ICONS.prescriptions,
      group: groups.care,
    },
    {
      href: "/management/prescription-exceptions",
      label: t.nav.prescriptionExceptions,
      description: t.management.landing.tiles.prescriptionExceptions,
      icon: SECTION_ICONS.prescriptions,
      group: groups.care,
    },
    {
      href: "/management/diets",
      label: t.nav.dietStock,
      description: t.management.landing.tiles.diets,
      icon: SECTION_ICONS.diet,
      group: groups.care,
    },
    {
      href: "/management/recurring-jobs",
      label: t.nav.recurringJobs,
      description: t.management.landing.tiles.recurringJobs,
      icon: NAV_ICONS.recurringJobs,
      group: groups.running,
    },
    {
      href: "/management/stock-usage",
      label: t.nav.stockUsage,
      description: t.management.landing.tiles.stockUsage,
      icon: Scale,
      group: groups.running,
    },
    {
      href: "/management/purchasing",
      label: t.nav.purchasing,
      description: t.management.landing.tiles.purchasing,
      icon: ShoppingCart,
      group: groups.money,
    },
    {
      href: "/management/cashflow",
      label: t.nav.cashflow,
      description: t.management.landing.tiles.cashflow,
      icon: Coins,
      group: groups.money,
    },
    {
      href: "/management/translations",
      label: t.nav.translations,
      description: t.management.landing.tiles.translations,
      icon: Languages,
      group: groups.running,
    },
    {
      href: "/management/merch-shop",
      label: t.nav.merchShop,
      description: t.management.landing.tiles.merchShop,
      icon: ShoppingBag,
      group: groups.money,
    },
    {
      href: "/admin/shop",
      label: t.nav.shopLinks,
      description: t.management.landing.tiles.shopLinks,
      icon: ShoppingBag,
      group: groups.money,
    },
    {
      href: "/management/animal-reports",
      label: t.nav.animalReports,
      description: t.management.landing.tiles.animalReports,
      icon: HandHeart,
      group: groups.care,
    },
    {
      href: "/management/expenses",
      label: t.nav.expenses,
      description: t.management.landing.tiles.expenses,
      icon: Coins,
      group: groups.money,
    },
    {
      href: "/management/tax-pack",
      label: t.nav.taxPack,
      description: t.management.landing.tiles.taxPack,
      icon: Coins,
      group: groups.money,
    },
    {
      href: "/management/health-schedule",
      label: t.nav.healthSchedule,
      description: t.management.landing.tiles.healthSchedule,
      icon: CalendarClock,
      group: groups.care,
    },
    {
      href: "/management/files",
      label: t.nav.files,
      description: t.management.landing.tiles.files,
      icon: FileText,
      group: groups.running,
    },
    {
      href: "/management/drive-links",
      label: t.appHome.cards.driveLinks,
      description: t.driveLinks.intro,
      icon: FileText,
      group: groups.running,
    },
    {
      href: "/management/foundation-papers",
      label: t.foundationPapers.title,
      description: t.management.landing.tiles.foundationPapers,
      icon: FileText,
      group: groups.running,
    },
    {
      href: "/management/foundation-papers/board-ids",
      label: t.foundationPapers.idTitle,
      description: t.management.landing.tiles.boardIds,
      icon: ShieldCheck,
      group: groups.running,
    },
    {
      href: "/text/approve",
      label: t.textApproval.title,
      description: t.management.landing.tiles.textApproval,
      icon: BadgeCheck,
      group: groups.publicFace,
    },
    {
      href: "/memes",
      label: t.nav.memes,
      description: t.management.landing.tiles.memes,
      icon: Laugh,
      group: groups.publicFace,
    },
    {
      href: "/reels",
      label: t.reels.title,
      description: t.management.landing.tiles.reels,
      icon: Film,
      group: groups.publicFace,
    },
    {
      href: WHO_DOES_WHAT_PATH,
      label: t.nav.whoDoesWhat,
      description: t.management.landing.tiles.whoDoesWhat,
      icon: Grid3x3,
      group: groups.running,
    },
  ];
  const listed = allTiles.filter((tile) => {
    // Not a registered page: Who does what opens on the roles.view activity (the Who does what card), asked through its own function.
    if (tile.href === WHO_DOES_WHAT_PATH) return opensWhoDoesWhat(perms);
    const route = routeFor(tile.href);
    return !!route && canOpen(perms, route);
  });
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
