"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { NAV_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { ROUTES, routeFor, sectionOf, type Section } from "@/lib/permissions/routes";
import { subjectMenuFor } from "@/lib/menu/subject-menu";
import { useMobileNav } from "./MobileNavContext";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Small pill after the label, e.g. "Demo". */
  badge?: string;
  /** What the pill means, for a pill that is only a number. */
  badgeTitle?: string;
  /** Other paths this entry lights up for: a section's pages that keep an address outside it. */
  also?: string[];
};

/** The registered pages a section's landing lists, so its entry lights up on any of them. */
const sectionPaths = (section: Section) => ROUTES.filter((r) => sectionOf(r) === section).map((r) => r.path);

/**
 * The link the current page belongs to: the longest href that is the path
 * or a parent of it. Longest wins so that /admin/security lights up
 * Security in the footer rather than Settings as well (and /admin/website,
 * a Management page, Management rather than Settings), and a segment
 * boundary is required so /clinics never claims /clinicsomething.
 */
function activeHref(pathname: string, items: NavItem[]): string | undefined {
  return items
    .flatMap((item) => [item.href, ...(item.also ?? [])].map((path) => ({ path, href: item.href })))
    .filter(({ path }) => pathname === path || pathname.startsWith(`${path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0]?.href;
}

export function NavLinks({
  canSettings,
  canManagement,
  canApprove,
  canOperations,
  hasTasks,
  canAppointments,
  urgentCount,
  openPaths,
}: {
  /** Opens any page in the Settings section: the Settings link. */
  canSettings: boolean;
  /** Opens any page in the Management section: the Management link. */
  canManagement: boolean;
  /** May approve what waits on /photos/approve (photos.approve or website.approve): the approval queue's link. */
  canApprove: boolean;
  /** Opens any page in the Operations section: its link (opensAnyIn, the landing's own guard). */
  canOperations: boolean;
  /**
   * Has recurring jobs of their own (recurring.do_own): My tasks leads the menu.
   * Without it the menu leads with Appointments, as a doctor's does.
   */
  hasTasks: boolean;
  /**
   * May open /appointments (the menu entry, which leads to the shelter-wide /upcoming-visits). Without tasks, a login that cannot open it
   * either gets no second entry: a volunteer's menu is Home, Residents and Enclosures.
   */
  canAppointments: boolean;
  /** My tasks due today or overdue, shown on the My tasks link when > 0. */
  urgentCount: number;
  /** Every registered page this login may open (canOpen). Layout reads it; it never widens what opens. */
  openPaths: string[];
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const { open, setOpen } = useMobileNav();
  const openSet = new Set(openPaths);
  // Links the registry pins outside the subject headings; the login's own cards (openPaths) decide whether each is drawn.
  const fixedLinks = (slot: "lead" | "footer"): NavItem[] =>
    ROUTES.filter((r) => r.sidebar === slot && openSet.has(r.path)).map((r) => ({ href: r.path, label: r.label(t), icon: r.icon }));

  // Grouped by how often each link is reached for (agreed with the user
  // 2026-09-23): the daily pages, then the role-gated sections.
  // Operations, Management and Settings are single links — their
  // landing pages are tile grids of everything inside them, so the sidebar
  // does not repeat those children. Since 2026-10-08 the daily field pages
  // and the clinic and contact lookups are tiles under Operations
  // (docs/decisions/2026-10-07-management-settings-split.md).
  const groups: NavItem[][] = [
    [
      // Home leads for everyone: the screen of jobs the sign-in lands on (home-screens, §8).
      { href: "/home", label: t.nav.home, icon: NAV_ICONS.home },
      // "What do I need to do today" (my-dashboard).
      // A doctor has no tasks: theirs is the clinic's appointments (Lutan,
      // 2026-09-29).
      ...(hasTasks
        ? [
            {
              href: "/my",
              label: t.nav.my,
              icon: NAV_ICONS.my,
              badge: urgentCount > 0 ? String(urgentCount) : undefined,
              badgeTitle: urgentCount > 0 ? t.my.navBadge(urgentCount) : undefined,
            },
          ]
        : canAppointments
          ? [
              {
                href: "/upcoming-visits",
                label: t.nav.appointments,
                icon: NAV_ICONS.appointments,
              },
            ]
          : []),
      // The fixed links the registry marks `sidebar: "lead"` (Residents), drawn for whoever opens them.
      ...fixedLinks("lead"),
      // The daily work (Lutan, 2026-10-08). Staff and volunteers have this
      // section and no other: it opens for anyone who can open one tile.
      ...(canOperations
        ? [
            {
              href: "/operations",
              label: t.nav.shelterOperations,
              icon: NAV_ICONS.shelterOperations,
              also: sectionPaths("operations"),
            },
          ]
        : []),
    ],
    // No Assistant entry: the header button opens it on every screen, and
    // its slide-over links through to the full /assistant page
    // (docs/decisions.md, 2026-09-25).
    [
      ...(canManagement
        ? [
            {
              href: "/management",
              label: t.nav.management,
              icon: NAV_ICONS.management,
              also: sectionPaths("management"),
            },
          ]
        : []),
      // The approval queue. Its only other way in is a card's Home tile, which Admin (holding no cards) never gets.
      ...(canApprove ? [{ href: "/photos/approve", label: t.photoApproval.title, icon: NAV_ICONS.approve }] : []),
      // "Settings" is the menu's name for the /admin pages; the URL and the
      // admin role keep their names (docs/decisions.md, 2026-09-23).
      ...(canSettings
        ? [{ href: "/admin", label: t.nav.settings, icon: NAV_ICONS.settings }]
        : []),
    ],
  ].filter((group) => group.length > 0);

  // Pinned to the bottom of the sidebar instead of sitting in the flow:
  // the pages you reach for now and then rather than while working
  // (customer request 2026-09-22). Security is admin-only but belongs with
  // the other occasional links; it is also a tile on the Settings page.
  const footerItems: NavItem[] = [
    { href: "/manual", label: t.nav.manual, icon: NAV_ICONS.manual },
    {
      href: "/releases",
      label: t.nav.releaseNotes,
      icon: NAV_ICONS.releaseNotes,
    },
    {
      href: "/account/password",
      label: t.nav.changePassword,
      icon: NAV_ICONS.changePassword,
    },
    // Security is admin-only (an adminOnly entry); the registry marks it `sidebar: "footer"`.
    ...fixedLinks("footer"),
  ];

  // Every page this login may open, grouped by subject (#mgnav). Layout only: the cards decided openPaths.
  const subjects = subjectMenuFor(
    (p) => openSet.has(p),
    (p) => routeFor(p)?.label(t) ?? p,
  ).map((g) => ({
    key: g.key,
    heading: t.nav.subjects[g.key],
    items: g.paths.flatMap((p) => {
      const route = routeFor(p);
      return route ? [{ href: p, label: route.label(t), icon: route.icon }] : [];
    }) as NavItem[],
  }));

  const current = activeHref(pathname, [...groups.flat(), ...subjects.flatMap((g) => g.items), ...footerItems]);

  const renderLinks = (list: NavItem[]) =>
    list.map((item) => {
      const Icon = item.icon;
      const isActive = item.href === current;

      return (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive ? "page" : undefined}
          className={`flex items-center gap-2 rounded px-3 py-2 text-sm font-medium ${
            isActive
              ? "bg-primary text-primary-foreground"
              : "text-muted hover:bg-surface-hover hover:text-foreground"
          }`}
        >
          <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="min-w-0">
            {item.label}
            {item.badge && (
              <span
                title={item.badgeTitle}
                className="ml-2 rounded-full border border-current px-1.5 py-px align-middle text-[10px] font-semibold uppercase tracking-wide"
              >
                {item.badge}
              </span>
            )}
          </span>
        </Link>
      );
    });

  // A thin rule between groups, none before the first.
  const renderGroups = () =>
    groups.map((group, index) => (
      <div
        key={group[0].href}
        className={`flex flex-col gap-1 ${
          index > 0 ? "mt-1 border-t border-border pt-2" : ""
        }`}
      >
        {renderLinks(group)}
      </div>
    ));

  const renderSubjects = () =>
    subjects.map((g) => (
      <details
        key={g.key}
        open={g.items.some((i) => i.href === current) || undefined}
        className="mt-1 border-t border-border pt-2"
      >
        <summary className="cursor-pointer rounded px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted hover:text-foreground">
          {g.heading}
        </summary>
        <div className="mt-1 flex flex-col gap-1">
          <Link href={`/hub/${g.key}`} className="rounded px-3 py-1 text-xs font-medium text-primary hover:underline">
            {t.hubs.openHub}
          </Link>
          {renderLinks(g.items)}
        </div>
      </details>
    ));

  return (
    <>
      {/* Desktop: persistent sidebar */}
      <nav className="hidden w-48 shrink-0 flex-col gap-1 border-r border-border bg-surface p-4 md:sticky md:top-[var(--app-header-h)] md:flex md:h-[calc(100dvh-var(--app-header-h))] md:self-start md:overflow-y-auto md:overscroll-contain">
        {renderGroups()}
        {renderSubjects()}
        {/* The sidebar is pinned under the header and exactly as tall as the
            rest of the window, so mt-auto puts this group at the bottom of
            the window; a menu longer than the window (an admin's on a small
            laptop) scrolls inside the sidebar and the group follows the list. */}
        <div className="mt-2 flex flex-col gap-1 border-t border-border bg-surface pt-3 md:mt-auto">
          {renderLinks(footerItems)}
        </div>
      </nav>

      {/* Mobile: hamburger-toggled drawer, only mounted while open */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <nav
            id="mobile-nav"
            aria-label={t.nav.menu}
            className="absolute inset-y-0 left-0 flex w-64 max-w-[80vw] flex-col gap-1 overflow-y-auto border-r border-border bg-surface p-4 shadow-xl"
          >
            {renderGroups()}
            {renderSubjects()}
            {/* The drawer scrolls, so the same group simply comes last
                behind a divider instead of being pinned to the bottom. */}
            <div className="mt-2 flex flex-col gap-1 border-t border-border pt-3">
              {renderLinks(footerItems)}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
