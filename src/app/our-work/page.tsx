import type { Metadata } from "next";
import { PUBLIC_FRAME } from "@/lib/site/frame";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { getSiteOrigin } from "@/lib/site-origin";
import { loadSiteContent } from "@/lib/site/content";
import { defaultShareImage, shareImageMetadata } from "@/lib/site/share";
import { projectCategoryLabel } from "@/lib/i18n/enum-labels";
import { PROJECT_CATEGORIES } from "@/lib/projects/queries";
import { loadPublicProjects, parseCategoryParam } from "@/lib/projects/public";
import { PublicHeader } from "../adopt/PublicHeader";
import { PublicFooter } from "../adopt/PublicFooter";
import { ProjectCard } from "./ProjectCard";
import { HelpUsDoMore } from "./HelpUsDoMore";
import { requirePageVisible } from "@/lib/public-page-access";
import { publicAlternates, ogAlternateLocale } from "@/lib/site/alternates";
import { localizedHref } from "@/lib/public-paths";

/** Share tags like /adopt's — this page had none (public site review 2026-10-13, §8.2). */
export async function generateMetadata(): Promise<Metadata> {
  const [supabase, { t, locale }, origin] = await Promise.all([
    createClient(),
    getT(),
    getSiteOrigin(),
  ]);
  const content = await loadSiteContent(supabase);
  const title = `${t.ourWork.pageTitle} · ${t.header.appName}`;
  const description = t.ourWork.pageSubtitle;
  const share = shareImageMetadata(
    defaultShareImage(content, locale, t.header.appName),
    title,
    description,
  );
  return {
    title,
    description,
    ...(origin ? { metadataBase: origin } : {}),
    // The whole list is the page; ?category= is a view of it.
    alternates: publicAlternates("/our-work", locale),
    openGraph: {
      type: "website",
      title,
      description,
      url: localizedHref("/our-work", locale),
      siteName: t.header.appName,
      locale: locale === "th" ? "th_TH" : "en_GB",
      alternateLocale: ogAlternateLocale(locale),
      images: share.images,
    },
    twitter: share.twitter,
  };
}

/**
 * /our-work[?category=…] — every published project story as a card,
 * newest first. The category filter lives in the URL so a link to "all our
 * sterilisation work" can be shared, and the page stays server-rendered
 * (the same shape the /adopt filters item asks for). Chips are shown only
 * for categories that have a story, in the shelter's category order.
 */
export default async function OurWorkPage(props: PageProps<"/our-work">) {
  await requirePageVisible("our-work");
  const searchParams = await props.searchParams;
  const category = parseCategoryParam(searchParams.category);
  const supabase = await createClient();
  const { t, locale } = await getT();

  const { projects, error } = await loadPublicProjects(supabase);
  const present = new Set(projects.map((p) => p.category));
  const chips = PROJECT_CATEGORIES.filter((c) => present.has(c));
  const shown = category ? projects.filter((p) => p.category === category) : projects;

  const chipClass = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-medium transition ${
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-surface text-muted hover:border-primary hover:text-foreground"
    }`;

  return (
    <main className="flex flex-1 flex-col">
      <PublicHeader current="our-work" trail={[{ label: t.adopt.ourWorkNav }]} />

      <div className={`${PUBLIC_FRAME} flex flex-col gap-6 py-10`}>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[40px] font-bold leading-[1.05] text-site-ink sm:text-5xl xl:text-[60px]">
            {t.ourWork.pageTitle}
          </h1>
          <p className="max-w-2xl text-lg text-site-ink-soft sm:text-xl">{t.ourWork.pageSubtitle}</p>
        </div>

        {error && (
          <p className="text-sm text-danger">
            {t.ourWork.couldntLoad}: {error}
          </p>
        )}

        {chips.length > 1 && (
          <nav
            aria-label={t.ourWork.filterLabel}
            className="flex flex-wrap gap-2"
          >
            <Link
              href="/our-work"
              aria-current={category ? undefined : "page"}
              className={chipClass(!category)}
            >
              {t.ourWork.allCategories}
            </Link>
            {chips.map((c) => (
              <Link
                key={c}
                href={`/our-work?category=${encodeURIComponent(c)}`}
                aria-current={c === category ? "page" : undefined}
                className={chipClass(c === category)}
              >
                {projectCategoryLabel(t, c)}
              </Link>
            ))}
          </nav>
        )}

        {!error && shown.length === 0 && (
          <p className="rounded border border-border bg-surface p-6 text-center text-sm text-muted">
            {category && projects.length > 0
              ? t.ourWork.noneInCategory
              : t.ourWork.noneListed}
          </p>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((project) => (
            <ProjectCard key={project.id} project={project} locale={locale} t={t} />
          ))}
        </div>
        {!error && shown.length > 0 && <HelpUsDoMore t={t} />}
      </div>

      <PublicFooter />
    </main>
  );
}
