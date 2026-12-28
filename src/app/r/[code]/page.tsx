import { stripTagMarkup } from "@/lib/note-tags/text";
import { labelIn, type Labels } from "@/lib/i18n/labels";
import { residentText } from "@/lib/residents/labels";
import type { Metadata } from "next";
import Link from "@/components/Link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { CARD_WAIT_COOKIE } from "@/lib/residents/card-wait";
import { LogIn } from "lucide-react";
import { AvailableBadge } from "@/components/AvailableBadge";
import { loadSessionRole } from "@/lib/auth/app-access";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { cardLanding } from "@/lib/residents/card-landing";
import { WHO_AND_WHERE_COLUMNS, type WhoAndWhere } from "@/lib/residents/who-and-where";
import { placeName } from "@/lib/enclosures/names";
import { SYSTEM_ZONE } from "@/lib/enclosures/options";
import { createClient } from "@/lib/supabase/server";
import { driveImageUrl } from "@/lib/google/drive-client";
import { getT } from "@/lib/i18n/get-t";
import { getSiteOrigin } from "@/lib/site-origin";
import { getShareOrigin } from "@/lib/tags/origin";
import { tagHostPrefix } from "@/lib/tags/tag-host-request";
import { localizedField } from "@/lib/translations/localize";
import {
  compatibilityLabel,
  energyLevelLabel,
  speciesLabel,
  sexLabel,
  sizeLabel,
} from "@/lib/i18n/enum-labels";
import { formatAge, formatDate } from "@/lib/format";
import { loadResidentCard } from "@/lib/residents/card";
import { loadPublicStoriesFor } from "@/lib/adoption-updates/public";
import { PublicPhoto } from "@/components/PublicPhoto";
import { residentTagPath } from "@/lib/tags/links";
import { shareImageMetadata } from "@/lib/site/share";
import { LanguageSwitcher } from "@/app/LanguageSwitcher";
import { PublicHeader } from "@/app/adopt/PublicHeader";
import { PublicFooter } from "@/app/adopt/PublicFooter";

/**
 * The page behind a resident's RFID card (src/lib/tags/links.ts): the
 * R-code, so the card never carries a database id; a raw UUID is
 * accepted too for an older link.
 *
 * Who scanned decides what they get (docs/decisions.md, 2026-09-22): a
 * signed-in staff member is sent on to the hub; a visitor stays here and sees
 * the resident's public card — photo, name, age, sex, temperament and
 * the rest of public_resident_cards (0068) — for *any* resident, so a
 * card never dead-ends on a sign-in page. The route is therefore public
 * (src/lib/public-paths.ts) and reads with whatever key the request
 * has; the view is what limits what comes back.
 *
 * The hub redirect is temporary: a cached 308 would pin a printed card
 * to today's layout, and to whoever was signed in.
 */
export async function generateMetadata(
  props: PageProps<"/r/[code]">,
): Promise<Metadata> {
  const { code } = await props.params;
  const [supabase, { t }, origin] = await Promise.all([
    createClient(),
    getT(),
    getSiteOrigin(),
  ]);
  const resident = await loadResidentCard(supabase, code);
  if (!resident) return { title: t.header.appName };
  const title = `${resident.name} · ${t.header.appName}`;
  // The photo in the preview of a posted link. The public view only hands over an approved, non-medical one.
  const share = resident.profile_photo_drive_file_id
    ? shareImageMetadata(
        { url: `${await tagHostPrefix()}${driveImageUrl(resident.profile_photo_drive_file_id, 1200)}`, alt: resident.name },
        title,
        title,
      )
    : null;
  return {
    title,
    ...(origin ? { metadataBase: origin } : {}),
    ...(share ? { openGraph: { title, images: share.images }, twitter: share.twitter } : {}),
    // Not a page to be found by search: it exists for the card.
    robots: { index: false },
  };
}

export default async function ResidentCardPage(props: PageProps<"/r/[code]">) {
  const { code } = await props.params;
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    resident,
    { t, locale },
  ] = await Promise.all([supabase.auth.getUser(), loadResidentCard(supabase, code), getT()]);

  if (!resident) notFound();
  // Scan card left a waiting marker on this phone (iPhone): /scan/arrive decides, clears it, and falls back to this page.
  if (user && (await cookies()).get(CARD_WAIT_COOKIE)) redirect(`/scan/arrive?code=${encodeURIComponent(code)}`);
  // Never less than a stranger sees: the hub only for a login that can open the record, else the
  // card with what their role adds (docs/decisions/2026-10-07-name-card-taps.md).
  const appAccess = !!user && (await loadSessionRole(supabase))?.entersApp === true;
  const perms = appAccess ? await loadPermissions() : null;
  const readsRecord = can(perms, "resident.record", "read");
  let rowVisible = false;
  if (appAccess && readsRecord) {
    const { data } = await supabase.from("residents").select("id").eq("id", resident.id).limit(1);
    rowVisible = (data?.length ?? 0) > 0;
  }
  const landing = cardLanding({
    appAccess,
    readsRecord,
    rowVisible,
  });
  if (landing === "full") redirect(`/residents/${resident.id}`);

  // The extras: where it lives (the view a volunteer reads) and this person's own jobs.
  let place = "";
  const jobs: { href: string; label: string }[] = [];
  if (landing === "public-plus") {
    const { data } = await supabase
      .from("resident_who_and_where")
      .select(WHO_AND_WHERE_COLUMNS)
      .eq("id", resident.id)
      .limit(1)
      .returns<WhoAndWhere[]>();
    const w = data?.[0];
    if (w?.enclosure_name) {
      const zone =
        w.zone_name && w.zone_name !== SYSTEM_ZONE ? placeName(locale, w.zone_name, labelIn(w.labels, "zone_name", "th")) : "";
      place = [placeName(locale, w.enclosure_name, labelIn(w.labels, "enclosure_name", "th")), zone].filter(Boolean).join(", ");
    }
    if (resident.status === "Resident") {
      for (const [path, withResident, label] of [
        ["/medical/photos", true, t.appHome.jobs.addMedicalPhotos],
        ["/medical/weight", true, t.appHome.jobs.recordWeight],
        ["/medical/diets", false, t.appHome.jobs.feedSpecialDiets],
      ] as const) {
        const route = routeFor(path);
        if (route && canOpen(perms, route)) {
          jobs.push({ href: withResident ? `${path}?resident=${resident.id}` : path, label });
        }
      }
    }
  }

  const c = t.residentCard;
  const d = t.adopt.details;
  const text = {
    bio: localizedField(locale, resident.bio, resident.translations, "bio"),
    temperament: stripTagMarkup(
      localizedField(locale, resident.temperament_notes, resident.translations, "temperament_notes"),
    ),
  };

  const details = [
    resident.species && { label: d.species, value: speciesLabel(t, resident.species) },
    resident.breed && { label: d.breed, value: residentText(locale, resident.breed, labelIn(resident.labels, "breed", locale)) ?? resident.breed },
    resident.sex && { label: d.sex, value: sexLabel(t, resident.sex) },
    resident.size && { label: d.size, value: sizeLabel(t, resident.size) },
    resident.colour && { label: d.colour, value: residentText(locale, resident.colour, labelIn(resident.labels, "colour", locale)) ?? resident.colour },
    resident.estimated_age_years != null && {
      label: d.age,
      value: formatAge(t, resident.estimated_age_years, resident.age_estimated_on),
    },
    resident.intake_date && {
      label: c.withUsSince,
      value: formatDate(resident.intake_date, locale),
    },
  ].filter(Boolean) as { label: string; value: string }[];

  // Same fit chips as the adoption profile; the block hides when none set.
  const r = t.adopt.recommendation;
  const recommendation = [
    resident.good_with_dogs && {
      label: r.goodWithDogs,
      value: compatibilityLabel(t, resident.good_with_dogs),
      tone: resident.good_with_dogs,
    },
    resident.good_with_cats && {
      label: r.goodWithCats,
      value: compatibilityLabel(t, resident.good_with_cats),
      tone: resident.good_with_cats,
    },
    resident.good_with_children && {
      label: r.goodWithChildren,
      value: compatibilityLabel(t, resident.good_with_children),
      tone: resident.good_with_children,
    },
    resident.energy_level && {
      label: r.energyLevel,
      value: energyLevelLabel(t, resident.energy_level),
      tone: "neutral",
    },
  ].filter(Boolean) as { label: string; value: string; tone: string }[];
  const toneClass: Record<string, string> = {
    Yes: "border-success/40 bg-success/10 text-success",
    No: "border-danger/40 bg-danger/10 text-danger",
    Unknown: "border-border bg-background text-muted",
    neutral: "border-primary/40 bg-primary/10 text-primary",
  };

  // A card scanned after the animal has gone says so, gently, and
  // nothing else about them beyond the profile itself.
  const gone =
    resident.status === "Adopted"
      ? c.adopted(resident.name)
      : resident.status === "Deceased"
        ? c.passed(resident.name)
        : null;

  // Once adopted: the news the adopter agreed to share, from the public view only.
  const stories = resident.status === "Adopted" ? await loadPublicStoriesFor(supabase, resident.id) : [];

  // On the tag host (#tgdom) only a tag page and its photo are served: links into the shelter go to its own address, and the site
  // header and footer, whose links all point at pages that host does not serve, are left off.
  const prefix = await tagHostPrefix();
  const onTagHost = prefix !== "";
  const appBase = onTagHost ? ((await getShareOrigin()) ?? "") : "";
  const signInHref = `${appBase}/login?next=${encodeURIComponent(residentTagPath(code))}`;

  return (
    <main className="flex flex-1 flex-col">
      {!onTagHost && <PublicHeader />}
      {onTagHost && (
        <div className="flex justify-end px-6 pt-4 sm:px-12">
          <LanguageSwitcher tone="site" />
        </div>
      )}

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10 sm:px-12">
        {!user && (
          // Staff whose card opened in a browser they are not signed in on: a big button, back to this scan.
          <Link
            href={signInHref}
            className="flex min-h-14 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-4 text-base font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <LogIn className="h-5 w-5" aria-hidden />
            {c.workHere}
          </Link>
        )}
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
          {resident.profile_photo_drive_file_id ? (
            <img
              src={`${prefix}${driveImageUrl(resident.profile_photo_drive_file_id, 1200)}`}
              alt={resident.name}
              className="aspect-square w-full rounded-[20px] border border-border object-cover"
            />
          ) : (
            <div className="flex aspect-square w-full items-center justify-center rounded-[20px] border border-border bg-surface text-sm text-muted">
              {c.noPhoto}
            </div>
          )}

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {resident.ready_for_adoption && resident.status === "Resident" && (
                  <AvailableBadge label={t.adopt.availableForAdoption} />
                )}
                <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted">
                  {resident.resident_code}
                </span>
              </div>
              <h1 className="break-words font-display text-[32px] font-bold leading-tight text-site-ink sm:text-4xl">{resident.name}</h1>
              {resident.thai_name && (
                <p className="text-base text-muted">{resident.thai_name}</p>
              )}
            </div>

            {gone && (
              <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">
                {gone}
              </p>
            )}

            {stories.length > 0 && (
              <section aria-labelledby="stories-heading" className="flex flex-col gap-3">
                <h2 id="stories-heading" className="text-sm font-semibold text-foreground">
                  {t.adopt.successStories.cardHeading(resident.name)}
                </h2>
                {stories.map((story) => (
                  <figure key={story.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded bg-background">
                      <PublicPhoto
                        fileId={story.photoIds[0]}
                        alt={t.adopt.successStories.photoAlt(resident.name)}
                        sizes="(min-width: 640px) 380px, 100vw"
                        className="object-cover"
                        prefix={prefix}
                      />
                    </div>
                    {story.story && (
                      <blockquote className="whitespace-pre-line text-sm text-foreground">{story.story}</blockquote>
                    )}
                    {story.firstName && (
                      <figcaption className="text-xs text-muted">{t.adopt.successStories.from(story.firstName)}</figcaption>
                    )}
                  </figure>
                ))}
              </section>
            )}

            {details.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {details.map((detail) => (
                  <div key={detail.label}>
                    <dt className="text-muted">{detail.label}</dt>
                    <dd className="text-foreground">{detail.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {resident.is_desexed === true && (
              <ul className="flex flex-wrap gap-2" aria-label={t.adopt.health.heading}>
                <li className="rounded-full border border-success/40 bg-success/10 px-3 py-1 text-xs font-medium text-success">
                  ✓ {t.adopt.health.desexed}
                </li>
              </ul>
            )}

            {text.bio && (
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-semibold text-foreground">
                  {t.adopt.about(resident.name)}
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted">
                  {text.bio}
                </p>
              </div>
            )}

            {text.temperament && (
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-semibold text-foreground">
                  {t.adopt.temperament}
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted">
                  {text.temperament}
                </p>
              </div>
            )}

            {recommendation.length > 0 && (
              <section
                aria-labelledby="recommendation-heading"
                className="flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-5"
              >
                <h2 id="recommendation-heading" className="text-sm font-semibold text-foreground">
                  {r.heading(resident.name)}
                </h2>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  {recommendation.map((item) => (
                    <div key={item.label} className="flex flex-col gap-1">
                      <dt className="text-xs text-muted">{item.label}</dt>
                      <dd>
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${toneClass[item.tone]}`}
                        >
                          {item.value}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {resident.is_public_visible && resident.status === "Resident" && (
              <Link
                href={`${appBase}/adopt/${resident.id}`}
                className="w-fit rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
              >
                {c.fullProfile(resident.name)}
              </Link>
            )}
          </div>
        </div>

        {landing === "public-plus" ? (
          // Signed in but not allowed the full record: the card above is what a stranger sees; this is the extra.
          <section className="flex flex-col gap-3 border-t border-border pt-6">
            {place && (
              <p className="text-sm text-foreground">
                <span className="text-muted">{c.livesIn}</span> {place}
              </p>
            )}
            {jobs.length > 0 && (
              <div className="flex flex-col gap-2">
                <h2 className="text-sm font-semibold text-foreground">{c.yourJobs(resident.name)}</h2>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  {jobs.map((j) => (
                    <Link
                      key={j.href}
                      href={j.href}
                      className="flex min-h-12 items-center justify-center rounded bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
                    >
                      {j.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          /* Staff who scanned while signed out: sign in and come straight back. */
          <p className="flex flex-wrap items-center gap-2 border-t border-border pt-6 text-sm text-muted">
            <LogIn className="h-4 w-4" aria-hidden />
            {c.staffHint}
            <Link href={signInHref} className="inline-flex min-h-11 items-center md:min-h-9 font-medium text-foreground underline hover:text-primary">
              {c.staffSignIn}
            </Link>
          </p>
        )}
      </div>

      {!onTagHost && <PublicFooter />}
    </main>
  );
}
