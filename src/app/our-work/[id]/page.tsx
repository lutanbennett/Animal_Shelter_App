import type { Metadata } from "next";
import { PUBLIC_FRAME } from "@/lib/site/frame";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { driveImageUrl } from "@/lib/google/drive-client";
import { getT } from "@/lib/i18n/get-t";
import { projectCategoryLabel } from "@/lib/i18n/enum-labels";
import { formatProjectDate, projectDateIso } from "@/lib/format";
import { getSiteOrigin } from "@/lib/site-origin";
import { loadSiteContent } from "@/lib/site/content";
import { articleJsonLd, defaultShareImage, shareImageMetadata } from "@/lib/site/share";
import {
  loadPublicProject,
  loadPublicProjectPhotos,
  loadPublicProjects,
  publicProjectText,
  summaryLead,
  summaryParagraphs,
} from "@/lib/projects/public";
import { localizedField } from "@/lib/translations/localize";
import { LinkedText } from "@/components/LinkedText";
import { BackLink } from "../../adopt/BackLink";
import { PublicHeader } from "../../adopt/PublicHeader";
import { PublicFooter } from "../../adopt/PublicFooter";
import { ProjectCard } from "../ProjectCard";
import { StoryGallery, type StoryPhoto } from "./StoryGallery";
import { HelpUsDoMore } from "../HelpUsDoMore";
import { requirePageVisible } from "@/lib/public-page-access";
import { publicAlternates, ogAlternateLocale } from "@/lib/site/alternates";
import { localizedHref } from "@/lib/public-paths";

/**
 * Open Graph tags so a story pasted into Facebook or LINE previews with
 * its cover photo and opening line. The cover goes through the photo proxy
 * like every other image, so the scrapers fetch it unauthenticated the
 * same way a browser does.
 */
export async function generateMetadata(
  props: PageProps<"/our-work/[id]">,
): Promise<Metadata> {
  const { id } = await props.params;
  const [supabase, { t, locale }, origin] = await Promise.all([
    createClient(),
    getT(),
    getSiteOrigin(),
  ]);
  const [project, content] = await Promise.all([
    loadPublicProject(supabase, id),
    loadSiteContent(supabase),
  ]);
  if (!project) return { title: t.ourWork.pageTitle };

  const { title, summary } = publicProjectText(project, locale);
  const description = summary ? summaryLead(summary, 200) : t.ourWork.shareFallback;
  const fullTitle = `${title} · ${t.header.appName}`;
  // The cover; without one, the site's default picture (review §8.2).
  const image = project.cover_drive_file_id
    ? { url: driveImageUrl(project.cover_drive_file_id, 1200), alt: title }
    : defaultShareImage(content, locale, t.header.appName);
  const share = shareImageMetadata(image, fullTitle, description);

  return {
    title: fullTitle,
    description,
    ...(origin ? { metadataBase: origin } : {}),
    alternates: publicAlternates(`/our-work/${project.id}`, locale),
    openGraph: {
      type: "article",
      title: fullTitle,
      description,
      url: localizedHref(`/our-work/${project.id}`, locale),
      siteName: t.header.appName,
      locale: locale === "th" ? "th_TH" : "en_GB",
      alternateLocale: ogAlternateLocale(locale),
      images: share.images,
      ...(project.project_date ? { publishedTime: projectDateIso(project.project_date, project.project_date_precision) } : {}),
    },
    twitter: share.twitter,
  };
}

export default async function PublicProjectPage(
  props: PageProps<"/our-work/[id]">,
) {
  await requirePageVisible("our-work");
  const { id } = await props.params;
  const supabase = await createClient();
  const [{ t, locale }, origin] = await Promise.all([getT(), getSiteOrigin()]);

  const [project, photos, recent, content] = await Promise.all([
    loadPublicProject(supabase, id),
    loadPublicProjectPhotos(supabase, id),
    // Four newest, so three remain once this story is dropped from them.
    loadPublicProjects(supabase, 4),
    loadSiteContent(supabase),
  ]);
  if (!project) notFound();

  const { title, summary } = publicProjectText(project, locale);
  // The story as a schema.org Article, for a rich result: the same title,
  // opening line and picture the share tags carry (docs/seo-audit-2026-10-14.md, (b)).
  const jsonLd = articleJsonLd({
    origin,
    path: `/our-work/${project.id}`,
    title,
    description: summary ? summaryLead(summary, 200) : t.ourWork.shareFallback,
    image: project.cover_drive_file_id
      ? driveImageUrl(project.cover_drive_file_id, 1200)
      : defaultShareImage(content, locale, t.header.appName).url,
    logo: content?.logo_drive_file_id ? driveImageUrl(content.logo_drive_file_id, 1200) : undefined,
    // The story's date, else the day it was created (sort_date), as the sitemap does.
    datePublished: project.project_date ? projectDateIso(project.project_date, project.project_date_precision) : project.sort_date,
    locale,
    appName: t.header.appName,
  });
  const paragraphs = summaryParagraphs(summary);
  const ordered: StoryPhoto[] = photos.map((photo) => ({
    id: photo.id,
    drive_file_id: photo.drive_file_id,
    caption: localizedField(locale, photo.caption, photo.translations, "caption"),
  }));
  // The cover leads the gallery so the page opens on the shot staff chose;
  // the rest keep their arranged order.
  const galleryPhotos = [
    ...ordered.filter((p) => p.drive_file_id === project.cover_drive_file_id),
    ...ordered.filter((p) => p.drive_file_id !== project.cover_drive_file_id),
  ];
  const more = recent.projects.filter((p) => p.id !== project.id).slice(0, 3);

  return (
    <main className="flex flex-1 flex-col">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      <PublicHeader
        current="our-work"
        trail={[{ label: t.adopt.ourWorkNav, href: "/our-work" }, { label: title }]}
      />

      <article className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10 sm:px-12">
        <BackLink
          href="/our-work"
          className="-ml-1 flex min-h-11 w-fit items-center gap-1.5 text-base font-semibold text-muted hover:text-foreground"
        >
          {t.ourWork.backToAll}
        </BackLink>

        <header className="flex flex-col gap-3">
          <Link
            href={`/our-work?category=${encodeURIComponent(project.category)}`}
            className="inline-flex min-h-11 items-center md:min-h-9 w-fit text-sm font-semibold uppercase tracking-wide text-primary hover:underline"
          >
            {projectCategoryLabel(t, project.category)}
          </Link>
          <h1 className="font-display text-[40px] font-bold leading-[1.05] text-site-ink sm:text-5xl xl:text-[60px]">{title}</h1>
          {(project.project_date || project.location) && (
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {project.project_date && (
                <span className="flex items-center gap-1">
                  <CalendarDays aria-hidden="true" className="h-4 w-4" />
                  <time dateTime={projectDateIso(project.project_date, project.project_date_precision)}>
                    {formatProjectDate(project.project_date, project.project_date_precision, locale)}
                  </time>
                </span>
              )}
              {project.location && (
                <span className="flex items-center gap-1">
                  <MapPin aria-hidden="true" className="h-4 w-4" />
                  {project.location}
                </span>
              )}
            </p>
          )}
        </header>

        <StoryGallery title={title} photos={galleryPhotos} />

        {paragraphs.length > 0 && (
          <div className="flex flex-col gap-4 text-base leading-relaxed text-foreground sm:text-lg">
            {paragraphs.map((paragraph, index) => (
              <p key={index} data-reveal>
                <LinkedText text={paragraph} newTabLabel={t.common.opensInNewTab} />
              </p>
            ))}
          </div>
        )}
        <HelpUsDoMore t={t} />
      </article>

      {more.length > 0 && (
        <section
          aria-labelledby="more-stories-heading"
          className="border-t border-border bg-surface"
        >
          <div className={`${PUBLIC_FRAME} flex flex-col gap-5 py-10`}>
            <h2
              id="more-stories-heading"
              data-reveal
              className="text-lg font-semibold text-foreground"
            >
              {t.ourWork.moreStories}
            </h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((p) => (
                <ProjectCard key={p.id} project={p} locale={locale} t={t} />
              ))}
            </div>
          </div>
        </section>
      )}

      <PublicFooter />
    </main>
  );
}
