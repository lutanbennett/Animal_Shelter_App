import type { ReactNode } from "react";
import { headers } from "next/headers";
import { rememberPageFiles } from "@/lib/photos/page-files";
import { SHELTER_HEADER, requestShelterHeaders } from "@/lib/supabase/shelter-header";
import { getT } from "@/lib/i18n/get-t";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { loadWebsiteDrafts } from "@/lib/website/drafts";
import { PortalTabs, type PortalTab } from "./PortalTabs";
import { WebsiteDraftQueue } from "./WebsiteDraftQueue";
import { countWaitingByKind, loadWaitingEventPhotos, loadWaitingOriginMedia, loadWaitingProjectPhotos, loadWaitingPhotos } from "@/lib/photos/approval";
import { loadPendingPhotos } from "@/lib/photos/pending";
import { loadPickableResidents } from "@/lib/medical/residents";
import { ApproveQueue } from "./ApproveQueue";
import { PendingQueue } from "./PendingQueue";
import { EventPhotoQueue } from "./EventPhotoQueue";
import { ProjectPhotoQueue } from "./ProjectPhotoQueue";
import { OriginMediaQueue } from "./OriginMediaQueue";
import { QueuePager } from "./QueuePager";
import { queuePage, queuePageParam } from "@/lib/photos/queue-paging";

/**
 * Photos to approve: the resident photos filed by a login that may not publish (0217), waiting for someone who may,
 * and above them the photos filed by someone who did not know the animal (0218), waiting for
 * someone to say who is in them: tagged to an enclosure, or with no place at all (0332). Two lists and two cards on purpose
 * (docs/decisions/2026-10-17-photo-approval-queue.md): a pending photo has no resident yet.
 * Gated on photos.approve, the activity the database itself checks.
 */
export default async function ApprovePhotosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const tab = query.tab;
  // The page opens on photos.approve, which the approve_website card bundles. Each tab asks the activity its own approve
  // action asks (photos.approve for the photo tabs, website.approve for page changes); a tab nobody may use is not drawn.
  const { perms } = await requirePermission("photos.approve");
  const { t } = await getT();
  const supabase = await createClient();
  const showPhotos = can(perms, "photos.approve");
  const showWebsite = can(perms, "website.approve");
  // The tabs carry counts; only the open tab's list is loaded (#pgown t3).
  const [waiting, drafted] = await Promise.all([
    showPhotos ? countWaitingByKind(supabase) : null,
    showWebsite ? supabase.from("website_drafts").select("id", { count: "exact", head: true }) : null,
  ]);
  // A failed count is not an empty approval queue (CR-30).
  const countError = waiting?.error ?? drafted?.error;
  if (countError) throw new Error(countError.message);

  const tabs: PortalTab[] = [];
  if (waiting) {
    const { counts } = waiting;
    tabs.push({ key: "residents", label: t.photoApproval.tabs.residents, count: counts.residents });
    tabs.push({ key: "who", label: t.photoApproval.tabs.who, count: counts.who });
    tabs.push({ key: "events", label: t.photoApproval.tabs.events, count: counts.events });
    tabs.push({ key: "projects", label: t.photoApproval.tabs.projects, count: counts.projects });
    tabs.push({ key: "origins", label: t.photoApproval.tabs.origins, count: counts.origins });
  }
  if (drafted) tabs.push({ key: "website", label: t.photoApproval.tabs.website, count: drafted.count ?? 0 });

  const open = tabs.find((x) => x.key === tab) ?? tabs.find((x) => x.count > 0) ?? tabs[0];
  // Changing the resident of a waiting photo is managing it (the database asks photos.resident_manage).
  const canManage = can(perms, "photos.resident_manage");

  // At most 20 photos of the open tab are read and drawn (queue-paging.ts says why).
  const total = open?.count ?? 0;
  const page = open ? queuePage(query[queuePageParam(open.key)], total) : 1;

  // The rows were just read under this login's own cards, so their pictures need no second check (page-files.ts).
  const shelter = requestShelterHeaders((await headers()).get(SHELTER_HEADER))[SHELTER_HEADER] ?? "";
  const checked = async <T extends { driveFileId: string }>(rows: T[]): Promise<T[]> => {
    await rememberPageFiles(supabase, shelter, rows.map((r) => r.driveFileId));
    return rows;
  };

  let panel: ReactNode = null;
  if (open?.key === "residents") {
    const [photos, { residents, error }] = await Promise.all([loadWaitingPhotos(supabase, page).then(checked), loadPickableResidents(supabase)]);
    const who = tabs.find((x) => x.key === "who")?.count ?? 0;
    panel = <ApproveQueue photos={photos} canRemove={canManage} canReassign={canManage} residents={residents} loadError={error} othersWaiting={who > 0} />;
  } else if (open?.key === "who") {
    const [pending, { residents, error }] = await Promise.all([loadPendingPhotos(supabase, page).then(checked), loadPickableResidents(supabase)]);
    panel = <PendingQueue photos={pending} total={total} residents={residents} loadError={error} />;
  } else if (open?.key === "events") {
    panel = <EventPhotoQueue photos={await checked(await loadWaitingEventPhotos(supabase, page))} total={total} />;
  } else if (open?.key === "projects") {
    panel = <ProjectPhotoQueue photos={await checked(await loadWaitingProjectPhotos(supabase, page))} total={total} canApprove={showPhotos} />;
  } else if (open?.key === "origins") {
    panel = <OriginMediaQueue media={await checked(await loadWaitingOriginMedia(supabase, page))} total={total} canApprove={showPhotos} />;
  } else if (open?.key === "website") {
    panel = <WebsiteDraftQueue drafts={await loadWebsiteDrafts(supabase)} canDecide={showWebsite} />;
  }

  if (open && open.key !== "website") {
    panel = (
      <div className="flex flex-col gap-4">
        <QueuePager tab={open.key} page={page} total={total} />
        {panel}
        <QueuePager tab={open.key} page={page} total={total} />
      </div>
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.photoApproval.title}</h1>
        <p className="text-base text-muted">{t.photoApproval.intro}</p>
      </div>
      {open && <PortalTabs tabs={tabs} loadedKey={open.key} panel={panel} />}
    </main>
  );
}
