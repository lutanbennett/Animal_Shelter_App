import { noteShownFiles } from "@/lib/photos/check-once";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { readSiteContent, loadClinicVisitEstimate, type SiteContentRead } from "@/lib/site/content";
import { SITE_PAGE_SLUGS } from "@/lib/site/pages";
import { loadTranslations, translationKey } from "@/lib/translations/queries";
import { SiteSettingsForm } from "./SiteSettingsForm";
import { CreateSiteContentRow } from "./CreateSiteContentRow";
import { ClinicVisitEstimate } from "./ClinicVisitEstimate";
import { type SitePageRow } from "./SitePageForm";
import { HeroPhoto } from "./HeroPhoto";
import { ShelterLogo } from "./ShelterLogo";
import { GalleryPhotos, type GalleryPhotoRow } from "./GalleryPhotos";
import { FeaturedResident, type FeaturedResidentOption } from "./FeaturedResident";
import { ImpactBaselines } from "./ImpactBaselines";
import { PublicCount } from "./PublicCount";
import { IN_CARE_STATUSES } from "@/lib/management/report";
import { SHELTER_STATS_COLUMNS, type ImpactBaselineRow, type ShelterStats } from "@/lib/site/impact";
import type { LiveSwitchRow } from "./ImpactBaselines";
import { DonationChannels } from "./DonationChannels";
import { CHANNEL_COLUMNS, type DonationChannelRow } from "@/lib/site/donation-channels";
import { WebsiteTabs } from "./WebsiteTabs";
import { WEBSITE_TABS, type WebsiteTab } from "./tabs";
import { PageCards, type PageEditorMeta } from "./PageCards";
import { PublishedProjects, type PublishedProjectRow } from "./PublishedProjects";
import Link from "@/components/Link";
import { requirePermission, requireRoute } from "@/lib/permissions/require";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";

type PublicResidentRow = {
  id: string;
  name: string;
  species: string | null;
  breed: string | null;
  profile_photo_drive_file_id: string | null;
};

/** Two different problems that used to print one red sentence: no row yet, and a read that failed. */
function ContentProblem({ read, t, perms }: { read: SiteContentRead; t: Awaited<ReturnType<typeof getT>>["t"]; perms?: Awaited<ReturnType<typeof loadPermissions>> }) {
  const canCreate = perms ? can(perms, "website.content") : false;
  if (read.state === "missing") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted">{t.admin.website.nothingSetUp}</p>
        {/* Drawn only for the activity the action asks: website.content (CLAUDE.md, buttons follow cards). */}
        {canCreate && <CreateSiteContentRow canEdit={canCreate} />}
      </div>
    );
  }
  return (
    <p className="text-sm text-danger">
      {t.admin.website.couldntLoad}
      {read.state === "failed" ? `: ${read.message}` : ""}
    </p>
  );
}

export default async function WebsitePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  // Opens at read: the photo card holds website.content at read and website.gallery. What each part of the page
  // offers is asked of its own activity below, and its actions ask the same one.
  // A login that may only propose (website.propose, no website.content) gets the settings form alone, saving as a draft.
  const early = await loadPermissions();
  const draftOnly = can(early, "website.propose") && !can(early, "website.content", "read");
  if (draftOnly) {
    await requireRoute("/admin/website");
    const { t } = await getT();
    const draftRead = await readSiteContent(await createClient());
    const draftContent = draftRead.state === "ok" ? draftRead.content : null;
    return (
      <main className="flex flex-1 flex-col gap-6 p-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{t.admin.website.title}</h1>
          <p className="text-sm text-muted">{t.admin.website.subtitle}</p>
        </div>
        {draftContent ? <SiteSettingsForm content={draftContent} canPropose={can(early, "website.propose")} /> : <ContentProblem read={draftRead} t={t} />}
      </main>
    );
  }
  const { perms } = await requirePermission("website.content", "read");
  const canContent = can(perms, "website.content");
  const canGallery = can(perms, "website.gallery");
  const { tab } = await searchParams;
  const { t } = await getT();

  const supabase = await createClient();

  // Only the photo strip is open to a login that does not edit the page itself.
  const shownTabs: readonly WebsiteTab[] = canContent ? WEBSITE_TABS : ["gallery"];
  // Only the open tab is read (#pgown t3); every query below is skipped unless its tab asks for it.
  const open = shownTabs.find((x) => x === tab) ?? shownTabs[0];
  const skip = { data: null, error: null };

  // The pairing is a read of resident data, so it asks what that read asks (resident.record at read, 0249), not the
  // website guard. Not read, and not drawn, where false. "Public" is public_resident_profiles, the view the adoption
  // pages read (private.on_website, 0350): public_resident_cards answers for every animal, so it would overcount.
  let pairing: { inCare: number; isPublic: number } | null = null;
  if (open === "home" && can(perms, "resident.record", "read")) {
    const [careRes, publicRes] = await Promise.all([
      supabase.from("resident_current_state").select("resident_id", { count: "exact", head: true }).in("current_status", [...IN_CARE_STATUSES]),
      supabase.from("public_resident_profiles").select("id", { count: "exact", head: true }),
    ]);
    if (careRes.error || publicRes.error || careRes.count === null || publicRes.count === null) {
      throw new Error(`Website admin: could not count residents: ${(careRes.error ?? publicRes.error)?.message ?? "no count returned"}`);
    }
    pairing = { inCare: careRes.count, isPublic: publicRes.count };
  }

  const [
    contentRead,
    clinicVisitEstimate,
    pagesResult,
    photosResult,
    publicResidentsResult,
    thaiNamesResult,
    publishedResult,
    baselinesResult,
    channelsResult,
    liveSwitchesResult,
    liveStatsResult,
  ] = await Promise.all([
      readSiteContent(supabase),
      // Not part of loadSiteContent: it is an internal figure kept out of
      // the column list every public page loads (0071).
      open === "contact" ? loadClinicVisitEstimate(supabase) : null,
      open !== "pages" ? skip : supabase
        .from("site_pages")
        .select("id, slug, title, body, updated_at")
        .returns<SitePageRow[]>(),
      open !== "gallery" ? skip : supabase
        .from("site_content_photos")
        .select("id, drive_file_id, alt")
        .order("sort_order")
        .returns<GalleryPhotoRow[]>(),
      // The featured-resident picker offers exactly what the public adoption
      // pages show, so it reads the same view they do rather than re-deriving
      // "publicly visible" from residents + resident_current_state here.
      open !== "home" ? skip : supabase
        .from("public_resident_profiles")
        .select("id, name, species, breed, profile_photo_drive_file_id")
        .order("name")
        .returns<PublicResidentRow[]>(),
      // The view leaves out thai_name (it's not public); admins can read it
      // from residents directly so the picker can search on it too.
      open !== "home" ? skip : supabase
        .from("residents")
        .select("id, thai_name")
        .eq("is_public_visible", true)
        .returns<{ id: string; thai_name: string | null }[]>(),
      // What /our-work shows right now: the same filter public_projects
      // applies (0042), read through the staff summary view for the
      // thumbnail. Most recently edited first, since a story just
      // published by mistake is the usual reason to be looking.
      // The summary view has no labels column, so the Thai names come from project_folders by id.
      open !== "projects" ? { data: [] as PublishedProjectRow[], error: null } : (async () => {
        const summary = await supabase
          .from("project_folder_summary")
          .select("id, name, top_level_category, project_date, project_date_precision, photo_count, thumbnail_drive_file_id")
          .eq("is_public", true)
          .not("parent_folder_id", "is", null)
          .order("updated_at", { ascending: false })
          .returns<Omit<PublishedProjectRow, "labels">[]>();
        const rows = summary.data ?? [];
        const names = rows.length
          ? await supabase.from("project_folders").select("id, labels").in("id", rows.map((r) => r.id)).returns<{ id: string; labels: PublishedProjectRow["labels"] }[]>()
          : { data: [], error: null };
        const byId = new Map((names.data ?? []).map((r) => [r.id, r.labels]));
        return { error: summary.error ?? names.error, data: rows.map((r) => ({ ...r, labels: byId.get(r.id) ?? null })) as PublishedProjectRow[] };
      })(),
      // The starting numbers behind the homepage band (0156).
      open !== "home" ? skip : supabase
        .from("impact_baselines")
        .select("key, label, labels, baseline_count, baseline_date, since_year, set_at, show_on_website")
        .order("key")
        .returns<ImpactBaselineRow[]>(),
      // Every way to give, hidden ones too (website.content reads the table; /donate reads the view).
      open !== "donate" ? skip : supabase
        .from("donation_channels")
        .select(CHANNEL_COLUMNS)
        .order("sort_order")
        .order("created_at")
        .returns<DonationChannelRow[]>(),
      // The live counts' switches (0328), and the counts so the screen can say when a switched-on
      // count is under LIVE_TILE_MIN. A switched-off count reads as null here.
      open !== "home" ? skip : supabase.from("public_stat_switches").select("key, show_on_website").returns<LiveSwitchRow[]>(),
      open !== "home" ? skip : supabase.from("public_shelter_stats").select(SHELTER_STATS_COLUMNS).returns<ShelterStats[]>(),
    ]);

  // An editor that shows empty lists on a failed read invites the admin to re-enter what is already
  // there, so any failed read stops the page (docs/decisions/2026-10-11-silent-empty-reads.md).
  for (const [what, result] of [
    ["pages", pagesResult],
    ["gallery photos", photosResult],
    ["public residents", publicResidentsResult],
    ["Thai names", thaiNamesResult],
    ["published projects", publishedResult],
    ["impact baselines", baselinesResult],
    ["ways to give", channelsResult],
    ["statistic switches", liveSwitchesResult],
    ["live counts", liveStatsResult],
  ] as const) {
    if (result.error) throw new Error(`Website admin: could not read ${what}: ${result.error.message}`);
  }

  const content = contentRead.state === "ok" ? contentRead.content : null;
  await noteShownFiles(supabase, [
    content?.hero_drive_file_id,
    content?.logo_drive_file_id,
    ...(photosResult.data ?? []).map((p) => p.drive_file_id),
    ...(publicResidentsResult.data ?? []).map((r) => r.profile_photo_drive_file_id),
    ...(publishedResult.data ?? []).map((r) => r.thumbnail_drive_file_id),
  ]);

  // In the app's order, not the table's; a page missing from the table
  // (it shouldn't be — 0059 seeds all five) is simply skipped.
  const pageRows = pagesResult.data ?? [];
  const pages = SITE_PAGE_SLUGS.map((slug) => pageRows.find((p) => p.slug === slug)).filter(
    (p): p is SitePageRow => Boolean(p),
  );
  const translations = await loadTranslations(
    supabase,
    "site_pages",
    pages.map((p) => p.id),
    /* #intpl: the editor panel shows Thai until it can choose a language */ "th",
  );

  const thaiNames = new Map(
    (thaiNamesResult.data ?? []).map((r) => [r.id, r.thai_name]),
  );
  const publicResidents: FeaturedResidentOption[] = (
    publicResidentsResult.data ?? []
  ).map((r) => ({
    ...r,
    thai_name: thaiNames.get(r.id) ?? null,
    current_status: null,
  }));

  // What each page's card says about its wording: when it was last edited, and whether a
  // Thai translation exists but is still empty. The editor itself is a page of its own now
  // (/admin/website/pages/<slug>), so the tab reads only what the card shows.
  const pageEditors: Record<string, PageEditorMeta> = Object.fromEntries(
    pages.map((page) => [
      page.slug,
      {
        updatedAt: page.updated_at,
        thaiMissing: [
          translations.get(translationKey(page.id, "title")),
          translations.get(translationKey(page.id, "body")),
        ].some((r) => r && !r.text?.trim()),
      },
    ]),
  );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.admin.website.title}
        </h1>
        <p className="text-sm text-muted">{t.admin.website.subtitle}</p>
        {can(perms, "appeal.run") && (
          <p className="text-sm text-muted">
            {t.admin.website.appealsNote}{" "}
            <Link href="/management/campaigns" className="underline underline-offset-4">
              {t.admin.website.appealsLink}
            </Link>
          </p>
        )}
      </div>

      {contentRead.state !== "ok" && <ContentProblem read={contentRead} t={t} perms={early} />}

      {content && (
        <WebsiteTabs
          loaded={open}
          tabs={shownTabs}
          ariaLabel={t.admin.website.tabs.aria}
          labels={t.admin.website.tabs.labels}
          panel={
            {
              home: (
                <>
                  <HeroPhoto heroDriveFileId={content.hero_drive_file_id} canChange={canGallery} />
                  <ShelterLogo logoDriveFileId={content.logo_drive_file_id} canChange={canGallery} />
                  <FeaturedResident
                    featuredResidentId={content.featured_resident_id}
                    residents={publicResidents}
                    canEdit={canContent}
                  />
                  {pairing && <PublicCount inCare={pairing.inCare} isPublic={pairing.isPublic} labels={t.admin.website.impact.publicCount} />}
                  <ImpactBaselines
                    rows={baselinesResult.data ?? []}
                    liveSwitches={liveSwitchesResult.data ?? []}
                    liveStats={liveStatsResult.data?.[0] ?? null}
                    canEdit={canContent}
                  />
                </>
              ),
              contact: (
                <>
                  <SiteSettingsForm content={content} canEdit={canContent} />
                  <ClinicVisitEstimate estimate={clinicVisitEstimate} canEdit={canContent} />
                </>
              ),
              pages: (
                <PageCards
                  hiddenPages={content.hidden_public_pages}
                  canEdit={canContent}
                  editors={pageEditors}
                />
              ),
              donate: <DonationChannels rows={channelsResult.data ?? []} canEdit={canContent} />,
              gallery: (
                <>
                  {/* A photo-strip login has no Home tab, so the hero control sits here for it. */}
                  {!canContent && canGallery && (
                    <HeroPhoto heroDriveFileId={content.hero_drive_file_id} canChange />
                  )}
                  {!canContent && canGallery && (
                    <ShelterLogo logoDriveFileId={content.logo_drive_file_id} canChange />
                  )}
                  <GalleryPhotos photos={photosResult.data ?? []} canEdit={canGallery} />
                </>
              ),
              projects: <PublishedProjects projects={publishedResult.data ?? []} canOpenProject={can(perms, "projects.folders", "read")} canEdit={canContent} />,
            }[open]
          }
        />
      )}
    </main>
  );
}
