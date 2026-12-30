import Image from "next/image";
import Link from "@/components/Link";
import { loadSessionRole } from "@/lib/auth/app-access";
import { DEFAULT_SIGNED_IN_PATH } from "@/lib/auth/next-path";
import { driveImageUrl } from "@/lib/google/drive-client";
import { getT } from "@/lib/i18n/get-t";
import { staffLoginHref } from "@/lib/site-hosts";
import { frontDoorAccess, onFrontDoor } from "@/lib/auth/front-door";
import { CHOOSER_PATH } from "@/lib/auth/chooser-path";
import { getSiteOrigin } from "@/lib/site-origin";
import { createClient } from "@/lib/supabase/server";
import { hasPublicFriends } from "@/lib/shelter-friends/public";
import { hasPublicShopLinks } from "@/lib/shop/shop-links";
import { hasPublicMerchProducts } from "@/lib/merch/shop";
import { hasLiveAppeals } from "@/lib/appeals/public";
import { preferredChannels, talkChannels } from "@/lib/site/channels";
import { LineQr } from "@/lib/site/line-qr";
import { loadSiteContent, socialLinks, visitingHoursLines } from "@/lib/site/content";
import {
  hiddenPagesOf,
  isPageHidden,
  PUBLIC_MENU_GROUPS,
  PUBLIC_PAGES,
  type PublicPage,
  type PublicSection,
} from "@/lib/public-pages";
import { localizedHref } from "@/lib/public-paths";
import { canSeeHiddenPages } from "@/lib/public-page-access";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { SignOutButton } from "../login/SignOutButton";
import {
  PublicMobileMenu,
  PublicNavGroup,
  type PublicFollowLink,
  type PublicNavEntry,
  type PublicNavLink,
  type PublicTalkLink,
} from "./PublicNav";
import { jsonLdScript } from "@/lib/site/json-ld";
import { NavTrail } from "./BackLink";
import { SpringMotion } from "./SpringMotion";

export type { PublicSection };

/**
 * One step of the trail under the header. No `href` on the last (the page the
 * visitor is on) or on a step that is only a heading, like Get involved.
 */
export type PublicCrumb = { label: string; href?: string };

/**
 * Header for the public pages (docs/design/, part 1 of the redesign). Four
 * entries — Adopt ▾ · Get involved ▾ · Our work · About & contact (and
 * Services ▾, which holds desexing drives) — then the language toggle and
 * Donate, the one thing every page of a shelter site asks for. Below a laptop's width the entries move into a full-screen
 * menu (PublicNav.tsx) and only Donate stays beside the menu button.
 *
 * It also carries data-public-site, which is what switches the page to the
 * public site's light theme (globals.css, "Public site").
 *
 * `current` marks the section the visitor is in, so its link reads as
 * where they are rather than a way out.
 *
 * `trail` is the breadcrumb under the bar, without Home, which is always the
 * first step: [{ label: "Adopt", href: "/adopt" }, { label: "Panda" }]. It is
 * shown from a tablet up; on a phone the menu's Home entry and a detail
 * page's back link do that job. Pages with no trail (the home page) show none.
 */
export async function PublicHeader({
  current,
  trail,
}: {
  current?: PublicSection;
  trail?: PublicCrumb[];
}) {
  const [{ t, locale }, supabase, origin] = await Promise.all([
    getT(),
    createClient(),
    trail ? getSiteOrigin() : null,
  ]);
  const [
    {
      data: { user },
    },
    showFriends,
    showShop,
    showMerch,
    liveAppeals,
    site,
  ] = await Promise.all([
    supabase.auth.getUser(),
    hasPublicFriends(),
    hasPublicShopLinks(supabase),
    hasPublicMerchProducts(supabase),
    hasLiveAppeals(),
    loadSiteContent(supabase),
  ]);
  // Staff get "Open the app". A public viewer (src/lib/auth/app-access.ts)
  // is a visitor here with nothing to open — only a way to sign out. A
  // Signed-in states: with the addresses split (docs/decisions/2026-10-21-domain-split-followups.md)
  // a public-address visitor has no session, so `staff`/`user` can only be true while one
  // address serves everything. Kept, not removed: that is today's state everywhere.
  // visitor who isn't signed in sees neither here: Staff login is in the footer and, on a phone, the menu.
  const staff = user ? (await loadSessionRole(supabase))?.entersApp === true : false;
  // #cjhom: on the platform front door (which maps to no shelter, so entersApp is never true there) the
  // way back is the one sign-in would have taken, asked through frontDoorLanding, not a second rule.
  const frontDoor = await onFrontDoor();
  const access = user && !staff && frontDoor ? await frontDoorAccess(supabase) : null;
  const landing = access && (access.console || access.shelters) ? access : null;
  const loginHref = frontDoor ? "/login" : staffLoginHref();
  const n = t.publicNav;
  // Hidden pages (Admin → Website) leave the menu, the Donate button included. A website editor
  // who is looking at a hidden page is told so, because only they can get here.
  const hidden = hiddenPagesOf(site?.hidden_public_pages);
  const showHiddenBanner = !!current && isPageHidden(current, hidden) && (await canSeeHiddenPages());

  // The menu comes from the one list of pages (src/lib/public-pages.ts): groups in
  // their order, a top-level link where it stands among them. Some pages carry a
  // rule the list cannot: Appeals is always listed (with none live it follows
  // Donate, and /campaigns says nothing is open), Shelter Friends only once there is
  // someone to thank and Shop for the shelter only once an entry is shown (each
  // also while the visitor is on it, so the page stays marked), and Donate's entry ("care") is there only while no appeal is live
  // — with one, the Appeals entry is the sponsorship page.
  const pageLink = (page: PublicPage, navKey?: string): PublicNavLink => ({
    key: navKey ?? page.key,
    href: localizedHref(page.href, locale),
    label: (page.menu?.label ?? page.label)(t),
    current: page.key === current,
  });
  const showAppeals = liveAppeals || current === "appeals";
  const menuPages = PUBLIC_PAGES.filter((p) => {
    if (!p.menu || isPageHidden(p.key, hidden)) return false;
    if (p.key === "donate") return !showAppeals;
    if (p.key === "friends") return showFriends || current === "friends";
    if (p.key === "shop") return showShop || current === "shop";
    if (p.key === "shop-merch") return showMerch || current === "shop-merch";
    return true;
  });
  const allEntries: PublicNavEntry[] = [];
  for (const page of menuPages) {
    const group = page.menu?.group;
    if (!group) {
      allEntries.push({ kind: "link", link: pageLink(page) });
      continue;
    }
    let entry = allEntries.find((e) => e.kind === "group" && e.key === group);
    if (!entry) {
      const heading = PUBLIC_MENU_GROUPS.find((g) => g.key === group)!;
      entry = { kind: "group", key: group, label: heading.label(t), links: [] };
      allEntries.push(entry);
    }
    if (entry.kind === "group") {
      // "care" is never the current page: Donate is, through the button beside the menu.
      entry.links.push(
        page.key === "donate" ? { ...pageLink(page, page.menu?.navKey), current: false } : pageLink(page),
      );
    }
  }
  // A group with nothing in it is left out rather than shown as an empty menu.
  const entries = allEntries.filter((entry) => entry.kind === "link" || entry.links.length > 0);
  const donatePage = PUBLIC_PAGES.find((p) => p.key === "donate")!;
  const donate: PublicNavLink | null = isPageHidden("donate", hidden)
    ? null
    : { ...pageLink(donatePage, "donate"), label: donatePage.label(t) };
  const home: PublicNavLink = pageLink(PUBLIC_PAGES.find((p) => p.key === "home")!);

  const account = user ? (
    landing ? (
      <span className="flex flex-wrap items-center gap-x-4">
        {landing.console && (
          <a href="/platform" className="flex min-h-11 items-center whitespace-nowrap text-[15px] font-semibold text-site-ink-muted underline-offset-4 hover:text-site-ink hover:underline">
            {t.admin.productAdmin.about.openConsole}
          </a>
        )}
        {landing.shelters && (
          <a href={CHOOSER_PATH} className="flex min-h-11 items-center whitespace-nowrap text-[15px] font-semibold text-site-ink-muted underline-offset-4 hover:text-site-ink hover:underline">
            {t.admin.productAdmin.about.signInChooser}
          </a>
        )}
      </span>
    ) : staff ? (
      <Link
        href={DEFAULT_SIGNED_IN_PATH}
        className="flex min-h-11 items-center whitespace-nowrap text-[15px] font-semibold text-site-ink-muted underline-offset-4 hover:text-site-ink hover:underline"
      >
        {t.adopt.openApp}
      </Link>
    ) : (
      <SignOutButton className="flex min-h-11 items-center whitespace-nowrap text-[15px] font-semibold text-site-ink-muted underline-offset-4 hover:text-site-ink hover:underline" />
    )
  ) : null;
  // In the phone menu a signed-out visitor gets a quiet Staff login too: the
  // footer link is ~6.7 screens down on a phone (dry run F-16). Same slot and
  // weight as Open the app — below the language toggle, never beside Adopt
  // or Donate. Laptops keep the footer link, which is a short scroll there.
  const mobileAccount =
    account ?? (
      <a
        href={loginHref}
        className="flex min-h-11 items-center whitespace-nowrap text-[15px] font-semibold text-site-ink-muted underline-offset-4 hover:text-site-ink hover:underline"
      >
        {t.publicFooter.staffLogin}
      </a>
    );

  const hours = visitingHoursLines(locale, site);
  const social = socialLinks(site);
  const f = t.publicFooter;
  // The phone menu's "Talk to us" buttons, in the shelter's order (LINE
  // first unless they chose otherwise); only channels with a value appear.
  const talkLabels = {
    line: n.line,
    phone: n.call,
    messenger: n.messenger,
    whatsapp: n.whatsapp,
    instagram: t.contactChannels.name.instagram,
    email: t.contactChannels.name.email,
  };
  const talkLinks: PublicTalkLink[] = talkChannels(preferredChannels(site), { email: false }).map(
    (c) => ({ kind: c.channel, href: c.href, label: talkLabels[c.channel] }),
  );
  // Follow us: X sits with Facebook and Instagram — a follow link, not a
  // way to talk to the shelter.
  const followLinks: PublicFollowLink[] = [
    ...(social.facebook
      ? [{ kind: "facebook" as const, href: social.facebook, label: f.facebook }]
      : []),
    ...(social.instagram
      ? [{ kind: "instagram" as const, href: social.instagram, label: f.instagram }]
      : []),
    ...(social.x ? [{ kind: "x" as const, href: social.x, label: f.x }] : []),
  ];

  const brand = (
    <Link href={localizedHref("/", locale)} className="flex min-h-11 items-center gap-2.5 text-site-ink lg:gap-3">
      {/* This shelter's own logo (site_content.logo_drive_file_id). None uploaded: no image at all, the name alone. Asked for with NO width on purpose: a width is served as Drive's JPEG/WebP rendition, which flattens a transparent logo onto black (#m52yp, docs/decisions/2026-11-21-logo-served-as-original.md). */}
      {site?.logo_drive_file_id && (
        <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center lg:h-16 lg:w-16">
          <Image
            src={driveImageUrl(site.logo_drive_file_id)}
            alt=""
            width={128}
            height={128}
            className="h-full w-full object-contain"
            priority={current === "home"}
          />
        </span>
      )}
      <span className="font-display text-[17px] font-bold leading-tight xl:text-[22px]">
        {/* The short name on a phone, and on a small laptop where the five
            menu entries leave the full one wrapping onto three lines. */}
        <span className="whitespace-nowrap sm:hidden lg:inline xl:hidden">{n.shortName}</span>
        <span className="hidden sm:inline lg:hidden xl:inline">{t.header.appName}</span>
      </span>
    </Link>
  );
  const donateClass =
    "flex items-center whitespace-nowrap rounded-full bg-site-action font-bold text-site-on-action hover:bg-site-action-hover";

  return (
    <header data-public-site className="border-b border-site-line bg-site-paper font-site text-site-ink">
      {showHiddenBanner && (
        <p role="note" className="bg-site-sand px-4 py-2 text-center text-[15px] font-semibold text-site-ink">
          {n.hiddenBanner}
        </p>
      )}
      <div className="mx-auto flex h-[68px] w-full max-w-[1440px] items-center justify-between gap-4 px-4 lg:h-[88px] lg:gap-3 xl:gap-4 lg:px-8 xl:px-16">
        <SpringMotion />
        <NavTrail />
        {brand}

        <nav aria-label={n.label} className="hidden items-center gap-4 text-[15px] font-semibold lg:flex xl:gap-8 xl:text-[17px]">
          {entries.map((entry) =>
            entry.kind === "link" ? (
              <Link
                key={entry.link.key}
                href={entry.link.href}
                aria-current={entry.link.current ? "page" : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap hover:text-site-action ${
                  entry.link.current ? "text-site-action" : ""
                }`}
              >
                {entry.link.label}
              </Link>
            ) : (
              <PublicNavGroup key={entry.key} label={entry.label} links={entry.links} />
            ),
          )}
        </nav>

        {/* 1024 to 1279 (an iPad held sideways) is tighter here and in the menu: signed in, the usual spacing ran off the edge (#thscr). */}
        <div className="hidden items-center gap-3 lg:flex xl:gap-5">
          <LanguageSwitcher tone="site" />
          {account}
          {donate && (
            <Link
              href={donate.href}
              aria-current={donate.current ? "page" : undefined}
              className={`${donateClass} h-12 px-[18px] text-base xl:px-[26px] xl:text-[17px]`}
            >
              {donate.label}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {donate && (
            <Link
              href={donate.href}
              aria-current={donate.current ? "page" : undefined}
              className={`${donateClass} h-11 px-[18px] text-base`}
            >
              {donate.label}
            </Link>
          )}
          <PublicMobileMenu
            entries={entries}
            home={home}
            brand={brand}
            donate={donate}
            languageLabel={n.language}
            language={<LanguageSwitcher tone="site" />}
            account={mobileAccount}
            talk={{
              title: n.talkToUs,
              links: talkLinks,
              note: hours.length > 0 ? hours.join(" · ") : null,
              qr: <LineQr contactLine={site?.contact_line} label={f.lineQr} />,
              followTitle: n.followUs,
              follow: followLinks,
            }}
            labels={{
              open: t.nav.openMenu,
              close: t.nav.closeMenu,
              menu: t.header.appName,
              nav: n.label,
            }}
          />
        </div>
      </div>

      {trail && trail.length > 0 && (
        <Breadcrumb trail={[{ label: n.home, href: localizedHref("/", locale) }, ...trail.map((c) => (c.href ? { ...c, href: localizedHref(c.href, locale) } : c))]} label={n.breadcrumb} origin={origin} />
      )}
    </header>
  );
}

/**
 * Home › Adopt › Panda: each step a link, the last plain text marked
 * aria-current="page". Search engines get the same path as schema.org
 * BreadcrumbList data; a step with no link (a heading such as Get involved)
 * is left out of it, since a list item needs a URL.
 */
function Breadcrumb({
  trail,
  label,
  origin,
}: {
  trail: PublicCrumb[];
  label: string;
  origin: URL | null;
}) {
  const last = trail.length - 1;
  const linked = trail.filter((crumb, i) => i === last || crumb.href);
  const data =
    origin &&
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: linked.map((crumb, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: crumb.label,
        // The current page has no href here; its address is the page's own.
        ...(crumb.href ? { item: new URL(crumb.href, origin).href } : {}),
      })),
    });
  return (
    <nav
      aria-label={label}
      className="mx-auto hidden w-full max-w-[1440px] px-4 pb-2 text-[15px] text-site-ink-muted sm:block lg:px-8 xl:px-16"
    >
      <ol className="flex flex-wrap items-center gap-x-2">
        {trail.map((crumb, i) => (
          <li key={i} className="flex items-center gap-x-2">
            {i > 0 && <span aria-hidden="true">›</span>}
            {i === last ? (
              <span aria-current="page" className="font-semibold text-site-ink">
                {crumb.label}
              </span>
            ) : crumb.href ? (
              <Link
                href={crumb.href}
                className="flex min-h-9 items-center underline-offset-4 hover:text-site-action hover:underline"
              >
                {crumb.label}
              </Link>
            ) : (
              <span>{crumb.label}</span>
            )}
          </li>
        ))}
      </ol>
      {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data }} />}
    </nav>
  );
}
