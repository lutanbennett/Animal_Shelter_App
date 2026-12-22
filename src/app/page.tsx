import { labelIn, labelOr, type Labels } from "@/lib/i18n/labels";
import { residentText } from "@/lib/residents/labels";
import type { Metadata } from "next";
import Image from "next/image";
import { AvailableBadge } from "@/components/AvailableBadge";
import { EmptyPhoto } from "@/components/EmptyPhoto";
import { GalleryTile } from "./GalleryTile";
import Link from "next/link";
import { hiddenPagesOf, isPageHidden, pageHref, type PublicSection } from "@/lib/public-pages";
import { createClient } from "@/lib/supabase/server";
import { driveImageUrl } from "@/lib/google/drive-client";
import { getT } from "@/lib/i18n/get-t";
import { getSiteOrigin } from "@/lib/site-origin";
import { animalShelterJsonLd, defaultShareImage, shareImageMetadata, webSiteJsonLd } from "@/lib/site/share";
import { PublicPhoto } from "@/components/PublicPhoto";
import { localizedField } from "@/lib/translations/localize";
import type { PublicTranslations } from "@/lib/translations/types";
import { sexLabel, speciesLabel } from "@/lib/i18n/enum-labels";
import { formatAge, todayIso } from "@/lib/format";
import { appealPhase } from "@/lib/appeals/state";
import { appealProgress, loadPublicAppeals } from "@/lib/appeals/public";
import { AppealCard } from "./campaigns/AppealCard";
import { friendAnchor } from "@/lib/shelter-friends/friends";
import { loadPublicFriends } from "@/lib/shelter-friends/public";
import { loadSiteContent, pairedText } from "@/lib/site/content";
import { loadSitePages, sitePageText } from "@/lib/site/pages";
import { bodyLead } from "@/lib/site/body";
import {
  impactFigureStats,
  impactStats,
  IMPACT_FIGURE_COLUMNS,
  SHELTER_STATS_COLUMNS,
  type ImpactFigure,
  type ShelterStats,
} from "@/lib/site/impact";
import { SiteBody } from "@/components/SiteBody";
import { PublicHeader } from "./adopt/PublicHeader";
import { PublicFooter } from "./adopt/PublicFooter";
import { LockedLanding } from "./LockedLanding";
import { isPublicSiteLocked, isPublicSiteOff, type PublicSiteState } from "@/lib/public-site";
import { getPublicSiteState } from "@/lib/public-site-request";
import { loadSessionRole, signedInLandingPath } from "@/lib/auth/app-access";
import { redirect } from "next/navigation";
import { publicAlternates, ogAlternateLocale } from "@/lib/site/alternates";
import { localizedHref } from "@/lib/public-paths";

/** The "Pet of the week" card — read through public_resident_profiles. */
type FeaturedResident = {
  id: string;
  name: string;
  species: string | null;
  breed: string | null;
  labels: Labels;
  sex: string | null;
  estimated_age_years: number | null;
  age_estimated_on: string | null;
  is_desexed: boolean | null;
  ready_for_adoption: boolean;
  bio: string | null;
  hook_line: string | null;
  profile_photo_drive_file_id: string | null;
  translations: PublicTranslations;
};

type GalleryPhoto = { id: string; drive_file_id: string; alt: string; labels: Labels };

/** The mockup's band holds five logos and the "Your business here?" tile. */
const FRIENDS_SHOWN = 5;

/** Every section lines up with the header's edges (PublicHeader.tsx). */
const wrap = "mx-auto w-full max-w-[1440px] px-4 lg:px-8 xl:px-16";
const eyebrow = "text-sm font-bold uppercase tracking-[0.08em] text-site-accent";
const sectionHeading = "font-display text-3xl font-bold text-site-ink lg:text-[38px]";
const textLink =
  "inline-flex min-h-11 items-center font-bold underline underline-offset-4 hover:text-site-action-hover";

/**
 * Open Graph for the home page: the tagline as the description and the
 * hero photo as the image, so a link to the site previews as the site.
 */
export async function generateMetadata(): Promise<Metadata> {
  const [supabase, { t, locale }, origin, site] = await Promise.all([
    createClient(),
    getT(),
    getSiteOrigin(),
    getPublicSiteState(),
  ]);
  // Locked and signed out: no share preview — it would describe the site
  // the visitor can't see (docs/decisions.md, 2026-09-25).
  if (await showsLockedLanding(supabase, site)) {
    return { title: t.header.appName, robots: { index: false, follow: false } };
  }
  const content = await loadSiteContent(supabase);
  const description =
    pairedText(locale, content?.share_description, content?.share_description_th) ||
    pairedText(locale, content?.tagline, content?.tagline_th) ||
    t.home.shareFallback;
  // The hero photo, or the logo while none is set (src/lib/site/share.ts).
  const image = defaultShareImage(content, locale, t.header.appName);
  // The window title says what and where, for a search result that would
  // otherwise show only the name (public site review 2026-10-13, §8.3).
  const title = pairedText(locale, content?.meta_title, content?.meta_title_th) || t.home.metaTitle;
  const share = shareImageMetadata(image, title, description);

  return {
    title,
    description,
    ...(origin ? { metadataBase: origin } : {}),
    // This page's own address, relative so it follows metadataBase to the
    // public site's host (docs/seo-audit-2026-10-14.md, T3).
    alternates: publicAlternates("/", locale),
    openGraph: {
      type: "website",
      title,
      description,
      url: localizedHref("/", locale),
      siteName: t.header.appName,
      locale: locale === "th" ? "th_TH" : "en_GB",
      alternateLocale: ogAlternateLocale(locale),
      images: share.images,
    },
    twitter: share.twitter,
  };
}

/**
 * While the public site is locked (src/lib/public-site.ts) a signed-out
 * visitor gets the sign-in landing page here instead; signed-in staff
 * still see the home page, so they can test it.
 *
 * "Staff" is a login whose cards enter the app, never a session on its own
 * (#lkany): this asked `!user` until 2026-12-17, which is how Lutan reached
 * the locked home page from an adopter login by shortening the address. The
 * proxy holds the same line for every other website page; "/" is on the
 * locked path list, so it is decided here.
 */
async function showsLockedLanding(
  supabase: Awaited<ReturnType<typeof createClient>>,
  site: PublicSiteState,
): Promise<boolean> {
  if (!isPublicSiteLocked(site)) return false;
  // Off: nobody sees the website. A signed-in login never gets this far
  // (offSiteDestination sends it on first); this keeps the share preview
  // empty for everyone.
  if (isPublicSiteOff(site)) return true;
  return !(await loadSessionRole(supabase))?.entersApp;
}

/**
 * While the website is off (PUBLIC_SITE "off", src/lib/public-site.ts) "/"
 * shows no website to anyone. A signed-out visitor still gets the sign-in
 * landing page (Google's consent screen lists the homepage, so it stays a
 * page); a signed-in login is sent where a fresh sign-in would land — the
 * app, or /no-access when its cards open nothing. Never back to "/", so this
 * cannot loop (#br3f3). Null when the website is not off, or signed out.
 */
async function offSiteDestination(
  supabase: Awaited<ReturnType<typeof createClient>>,
  site: PublicSiteState,
): Promise<string | null> {
  if (!isPublicSiteOff(site)) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return signedInLandingPath(await loadSessionRole(supabase), null, site);
}

/**
 * The homepage, built on Lanna Care's mockup (docs/design/homepage-desktop.png,
 * part 2 of the redesign): hero, impact band, Shelter Friends, four ways to
 * help, then Pet of the week beside Our story. Every section that has no data
 * behind it — no hero photo, no stats, no published Friend, no featured
 * resident, no gallery — drops out rather than showing an empty frame.
 * Deviations from the mockup are in docs/decisions.md (2026-09-26).
 */
export default async function WelcomePage() {
  const supabase = await createClient();
  const site = await getPublicSiteState();
  const offDestination = await offSiteDestination(supabase, site);
  if (offDestination) redirect(offDestination);
  if (await showsLockedLanding(supabase, site)) return <LockedLanding />;
  const [{ t, locale }, origin] = await Promise.all([getT(), getSiteOrigin()]);

  const [content, pages, photosResult, statsResult, figuresResult, friendsResult] = await Promise.all([
    loadSiteContent(supabase),
    loadSitePages(supabase),
    supabase
      .from("public_site_content_photos")
      .select("id, drive_file_id, alt, labels")
      .order("sort_order")
      .limit(3)
      .returns<GalleryPhoto[]>(),
    supabase
      .from("public_shelter_stats")
      .select(SHELTER_STATS_COLUMNS)
      .limit(1)
      .returns<ShelterStats[]>(),
    // Hand-entered baseline plus the live count since its date (0156).
    supabase
      .from("public_impact_figures")
      .select(IMPACT_FIGURE_COLUMNS)
      .order("key")
      .returns<ImpactFigure[]>(),
    // The Shelter Friends band (0076) — the public view only.
    loadPublicFriends(supabase),
  ]);
  // Appeals still asking for money, at most three. A failed read drops the
  // strip rather than the home page.
  const openAppeals = await loadPublicAppeals(supabase)
    .then((all) => all.filter((a) => appealPhase(appealProgress(a)) === "open").slice(0, 3))
    .catch(() => []);
  // No friends (or a failed query): no band, rather than an empty thank-you.
  const friends = friendsResult.friends.slice(0, FRIENDS_SHOWN);

  // A page switched off in Admin → Website is not linked from here, and a block that exists only
  // to lead to it goes too (docs/decisions/2026-10-25-hiding-public-pages.md).
  const hidden = hiddenPagesOf(content?.hidden_public_pages);
  const shown = (key: PublicSection) => !isPageHidden(key, hidden);

  const gallery = photosResult.data ?? [];
  const tagline = pairedText(locale, content?.tagline, content?.tagline_th);
  const heroAlt = pairedText(locale, content?.hero_alt, content?.hero_alt_th);
  const story = pages.get("our-story");
  const storyText = story ? sitePageText(story, locale) : null;

  // Looked up through the public view rather than trusting the stored id:
  // a resident that has since been hidden, adopted or has died isn't in the
  // view, so the card simply disappears. Sequential because it depends on
  // the site_content row (anon can't join residents directly).
  let featured: FeaturedResident | null = null;
  if (content?.featured_resident_id) {
    const { data } = await supabase
      .from("public_resident_profiles")
      .select(
        "id, name, species, breed, labels, sex, estimated_age_years, age_estimated_on, is_desexed, ready_for_adoption, bio, hook_line, profile_photo_drive_file_id, translations",
      )
      .eq("id", content.featured_resident_id)
      .limit(1)
      .returns<FeaturedResident[]>();
    featured = data?.[0] ?? null;
  }
  // The featured card leads to the resident's page under /adopt.
  if (!shown("adopt")) featured = null;
  // The mockup's one-line hook: the hook line staff write on Edit resident
  // (0094), as the resident page shows it. While that is blank, which is
  // most residents, the bio's first paragraph, cut to a line or two.
  const featuredHook =
    localizedField(locale, featured?.hook_line, featured?.translations, "hook_line") ||
    bodyLead(localizedField(locale, featured?.bio, featured?.translations, "bio"), 160);
  const featuredFacts = featured
    ? [
        sexLabel(t, featured.sex),
        residentText(locale, featured.breed, labelIn(featured.labels, "breed", locale)) || speciesLabel(t, featured.species),
        featured.estimated_age_years != null &&
          formatAge(t, featured.estimated_age_years, featured.age_estimated_on),
        featured.is_desexed === true && t.home.featured.desexed,
      ].filter(Boolean)
    : [];

  // The strip is a nice-to-have: a failed query drops it rather than the page.
  // Totals first, then today's counts, with a live 0 or 1 left out (impact.ts).
  const stats = [
    ...impactFigureStats(figuresResult.data, locale === "th" ? "th" : "en", t.home.stats.sinceYear),
    ...impactStats(t, statsResult.data?.[0] ?? null),
  ];

  const h = t.home.howToHelp;
  // "Help with their care" → /donate, or → /campaigns while one is asking: the
  // card promises only what the page delivers (review §6.2, 2026-10-14).
  const careHref =
    openAppeals.length > 0 && shown("appeals") ? pageHref("appeals") : shown("donate") ? pageHref("donate") : null;
  const helpCards = [
    shown("adopt") && { key: "adopt", href: pageHref("adopt"), ...h.adopt },
    careHref && { key: "care", href: careHref, ...h.care },
    shown("foster") && { key: "foster", href: pageHref("foster"), ...h.foster },
    shown("volunteer") && { key: "volunteer", href: pageHref("volunteer"), ...h.volunteer },
  ].filter((card) => card !== false && card !== null) as { key: string; href: string; title: string; body: string; cta: string }[];
  const sf = t.shelterFriends.homeStrip;
  // What the site is, for search engines: schema.org AnimalShelter from the
  // same row the footer shows (public site review 2026-10-13, §8.2).
  const jsonLd = animalShelterJsonLd(
    content,
    origin,
    locale,
    t.header.appName,
    pairedText(locale, content?.share_description, content?.share_description_th) || tagline || t.home.shareFallback,
  );
  const webSite = webSiteJsonLd(origin, locale, t.header.appName);

  return (
    <main className="flex flex-1 flex-col font-site text-site-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      {webSite && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: webSite }} />}
      <PublicHeader current="home" />

      <section
        className={`${wrap} grid items-center gap-10 py-12 lg:pb-20 lg:pt-[72px] ${
          content?.hero_drive_file_id ? "lg:grid-cols-2" : ""
        }`}
      >
        <div className="flex flex-col gap-6">
          <p className={eyebrow}>
            {pairedText(locale, content?.hero_eyebrow, content?.hero_eyebrow_th) || t.home.eyebrow}
            <br />
            {pairedText(locale, content?.hero_place, content?.hero_place_th) || t.home.eyebrowPlace}
          </p>
          <h1 className="max-w-2xl font-display text-[40px] font-bold leading-[1.05] text-site-ink sm:text-5xl xl:text-[60px]">
            {pairedText(locale, content?.hero_heading, content?.hero_heading_th) || t.home.heroHeading}
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-site-ink-soft lg:text-xl">
            {tagline || t.home.heroLead}
          </p>
          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap gap-4">
            {shown("adopt") && (
              <Link
                href={pageHref("adopt")}
                className="spring-lift flex h-14 items-center rounded-full bg-site-ink px-[30px] text-lg font-bold text-site-paper hover:bg-site-ink-soft"
              >
                {t.home.meetAnimals}
              </Link>
            )}
            {/* Straight to the ways to give. "Give monthly" comes back when
                DonorBox has a monthly link (review §6.2, 2026-10-14). */}
            {shown("donate") && (
              <Link
                href="/donate#ways-to-give"
                className="spring-lift flex h-14 items-center rounded-full border-2 border-site-action px-[30px] text-lg font-bold text-site-action hover:border-site-action-hover hover:text-site-action-hover"
              >
                {t.home.helpFeedThem}
              </Link>
            )}
            </div>
            <Image
              src={content?.logo_drive_file_id ? driveImageUrl(content.logo_drive_file_id) : "/cooper-jaidee-icon.svg"}
              unoptimized={!content?.logo_drive_file_id}
              alt=""
              width={240}
              height={240}
              className="h-[120px] w-[120px] shrink-0 object-contain"
            />
          </div>
        </div>
        {content?.hero_drive_file_id && (
          <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-site-sand lg:aspect-auto lg:h-[460px]">
            <PublicPhoto
              fileId={content.hero_drive_file_id}
              alt={heroAlt || t.header.appName}
              priority
              fallback={1200}
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover object-[center_40%]"
            />
          </div>
        )}
      </section>

      {openAppeals.length > 0 && shown("appeals") && (
        <section aria-labelledby="appeals-strip-heading" className={`${wrap} pb-12`}>
          <div data-reveal className="flex flex-col gap-6 rounded-[20px] bg-site-sand p-6 sm:p-10">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
              <div className="flex flex-col gap-2">
                <h2
                  id="appeals-strip-heading"
                  className="font-display text-[28px] font-bold leading-tight text-site-ink lg:text-[32px]"
                >
                  {t.appeals.strip.heading}
                </h2>
                <p className="max-w-2xl text-[17px] leading-normal text-site-ink-soft">{t.appeals.strip.lead}</p>
              </div>
              <Link
                href={pageHref("appeals")}
                className="spring-lift flex h-[52px] shrink-0 items-center self-start rounded-full bg-site-action px-[26px] text-[17px] font-bold text-site-on-action hover:bg-site-action-hover lg:self-auto"
              >
                {t.appeals.strip.cta}
              </Link>
            </div>
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {openAppeals.map((appeal) => (
                <li key={appeal.id} className="flex">
                  <div className="flex w-full flex-col">
                    <AppealCard appeal={appeal} t={t} locale={locale} today={todayIso()} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {stats.length > 0 && (
        <section aria-labelledby="impact-heading" className={wrap}>
          <h2 id="impact-heading" className="sr-only">
            {t.home.stats.heading}
          </h2>
          {/* Up to seven tiles once every impact figure has a baseline (0156, 0169): rows of four, and a
              short last row centred rather than left hanging. */}
          <dl data-reveal className="flex flex-wrap justify-center gap-x-6 gap-y-8 rounded-[20px] bg-site-accent px-6 py-8 text-site-on-accent sm:px-10 sm:py-9">
            {stats.map((stat) => (
              <div key={stat.key} className="flex basis-[calc(50%-12px)] flex-col-reverse items-center gap-1.5 text-center lg:basis-[calc(25%-18px)]">
                <dt className="text-base leading-snug">{stat.label}</dt>
                <dd className="font-display text-4xl font-bold tabular-nums lg:text-[44px]">
                  {stat.value.toLocaleString(locale === "th" ? "th-TH" : "en-GB")}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {friends.length > 0 && shown("friends") && (
        <section aria-labelledby="shelter-friends-heading" className={`${wrap} pt-14`}>
          <div data-reveal className="flex flex-col gap-6 rounded-[20px] bg-site-sand p-6 sm:p-10">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
              <div className="flex flex-col gap-2">
                <h2
                  id="shelter-friends-heading"
                  className="font-display text-[28px] font-bold leading-tight text-site-ink lg:text-[32px]"
                >
                  {sf.heading}
                </h2>
                <p className="max-w-2xl text-[17px] leading-normal text-site-ink-soft">
                  {sf.subtitle}
                </p>
              </div>
              {/* What being a Friend means and how to join; still no sign-up
                  form — the page's contact card is how a business gets in
                  touch (docs/decisions.md, 2026-09-26 and 2026-09-27). */}
              {shown("friends-join") && (
                <Link
                  href={pageHref("friends-join")}
                  className="spring-lift flex h-[52px] shrink-0 items-center self-start rounded-full bg-site-ink px-[26px] text-[17px] font-bold text-site-paper hover:bg-site-ink-soft lg:self-auto"
                >
                  {sf.become}
                </Link>
              )}
            </div>
            {/* A logo (and its name underneath) where there's a logo, just
                the name where there isn't — each a way into that friend's
                card on /friends. Soft tile, no border: a shade darker than
                the sand band instead of a paper box on top of it (docs/decisions.md,
                2026-09-28) — chosen over no-tile / logo-as-tile / round-badge
                after a side-by-side. */}
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {friends.map((friend) => (
                <li key={friend.id}>
                  <Link
                    href={`/friends#${friendAnchor(friend.id)}`}
                    title={friend.name}
                    className="spring-lift flex h-28 flex-col items-center justify-center gap-1.5 rounded-[14px] bg-site-line p-3 text-center"
                  >
                    {friend.logo_drive_file_id ? (
                      <>
                        <Image
                          src={driveImageUrl(friend.logo_drive_file_id, 400)}
                          alt=""
                          width={144}
                          height={56}
                          className="h-14 w-auto max-w-full object-contain"
                        />
                        <span className="w-full truncate text-xs font-semibold text-site-ink-muted">
                          {friend.name}
                        </span>
                      </>
                    ) : (
                      <span className="line-clamp-3 text-sm font-semibold text-site-ink-muted">
                        {friend.name}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
              {shown("friends-join") && (
                <li>
                  {/* action-hover, not action: terracotta text on the sand
                      band is 4.46:1, just under AA (decisions.md, part 1). */}
                  <Link
                    href={pageHref("friends-join")}
                    className="spring-lift flex h-28 items-center justify-center rounded-[14px] border-2 border-dashed border-site-action p-2 text-center text-[15px] font-bold text-site-action-hover hover:bg-site-paper"
                  >
                    {sf.yourBusiness}
                  </Link>
                </li>
              )}
            </ul>
            <Link href={pageHref("friends")} className={`${textLink} self-start text-site-action-hover`}>
              {sf.seeAll} &rarr;
            </Link>
          </div>
        </section>
      )}

      {helpCards.length > 0 && (
        <section
          aria-labelledby="how-to-help-heading"
          className={`${wrap} flex flex-col gap-7 pt-16 lg:pt-[72px]`}
        >
          <div data-reveal className="flex flex-col gap-2">
            <h2 id="how-to-help-heading" className={sectionHeading}>
              {h.heading}
            </h2>
            <p className="text-lg text-site-ink-soft">{h.subtitle}</p>
          </div>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {helpCards.map((card) => (
              <li key={card.key} className="flex">
                <Link
                  href={card.href}
                  data-reveal
                  className="spring-lift group flex flex-1 flex-col gap-2.5 rounded-2xl border border-site-line bg-site-paper p-7 hover:border-site-line-strong"
                >
                  <span className="font-display text-2xl font-bold text-site-ink">{card.title}</span>
                  <span className="text-base leading-normal text-site-ink-soft">{card.body}</span>
                  <span className="mt-auto pt-1.5 font-bold text-site-action group-hover:text-site-action-hover group-hover:underline">
                    {card.cta} &rarr;
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        className={`${wrap} grid gap-10 py-16 lg:pb-20 lg:pt-[72px] ${
          featured ? "lg:grid-cols-2" : ""
        }`}
      >
        {featured && (
          <Link
            href={`/adopt/${featured.id}`}
            aria-labelledby="featured-name"
            data-reveal
            className="spring-lift group flex flex-col self-start overflow-hidden rounded-[20px] border border-site-line bg-site-paper hover:border-site-line-strong"
          >
            <div className="relative aspect-[4/3] w-full bg-site-sand sm:aspect-auto sm:h-[280px]">
              {featured.profile_photo_drive_file_id ? (
                <PublicPhoto
                  fileId={featured.profile_photo_drive_file_id}
                  alt={featured.name}
                  fallback={1200}
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover object-[center_30%]"
                />
              ) : (
                <EmptyPhoto label={t.home.featured.noPhoto} />
              )}
              {featured.ready_for_adoption && (
                <AvailableBadge label={t.adopt.availableForAdoption} className="absolute left-4 top-4" />
              )}
            </div>
            <div className="flex flex-col gap-2.5 p-7">
              <p className={eyebrow}>{t.home.featured.heading}</p>
              <h2 id="featured-name" className="font-display text-[32px] font-bold leading-tight text-site-ink">
                {featured.name}
              </h2>
              {featuredFacts.length > 0 && (
                <p className="text-base text-site-ink-soft">{featuredFacts.join(" · ")}</p>
              )}
              {featuredHook && (
                <p className="text-[17px] leading-relaxed text-site-ink">{featuredHook}</p>
              )}
              <span className="flex min-h-11 items-center font-bold text-site-action underline underline-offset-4 group-hover:text-site-action-hover">
                {t.home.featured.readStory(featured.name)} &rarr;
              </span>
            </div>
          </Link>
        )}

        <div className={`flex flex-col gap-6 ${featured ? "" : "max-w-3xl"}`}>
          <h2 data-reveal className={sectionHeading}>
            {storyText?.title || t.home.ourStoryFallback}
          </h2>
          {storyText?.bodyIsOriginal && (
            <p role="note" className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
              {t.sitePages.englishOnly}
            </p>
          )}
          <div data-reveal>
            <SiteBody body={storyText?.body} size="lg" />
          </div>
          {gallery.length > 0 && (
            <div data-reveal className="grid grid-cols-3 gap-3">
              {gallery.map((photo) => (
                <GalleryTile
                  key={photo.id}
                  src={driveImageUrl(photo.drive_file_id, 400)}
                  alt={labelOr(photo.labels, "alt", locale, photo.alt)}
                />
              ))}
            </div>
          )}
          {(shown("about") || shown("our-work")) && (
            <div className="flex flex-col items-start gap-1">
              {shown("about") && (
                <Link href={pageHref("about")} className={`${textLink} self-start text-site-action`}>
                  {t.home.readMoreAbout} &rarr;
                </Link>
              )}
              {shown("our-work") && (
                <Link href={pageHref("our-work")} className={`${textLink} self-start text-site-action`}>
                  {t.home.seeOurWork} &rarr;
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      <PublicFooter content={content} />
    </main>
  );
}
