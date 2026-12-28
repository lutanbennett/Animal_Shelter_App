import { notFound } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { todayIso } from "@/lib/format";
import { hasEventEnded } from "@/lib/events/ended";
import { requirePermission } from "@/lib/permissions/require";
import { loadEventPhotos, loadLinkChoices, loadStaffEvent } from "@/lib/events/staff";
import { toHhmm, type EventFields } from "@/lib/events/form";
import { EventForm } from "../EventForm";
import { EventPhotos } from "../EventPhotos";
import { EventWebsitePanel } from "../EventWebsitePanel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Management → Events → one event: its words, its gallery and whether it is on the website. */
export default async function EventPage(props: PageProps<"/management/events/[id]">) {
  const { supabase, perms } = await requirePermission("events.run");
  const { t } = await getT();
  const a = t.eventsAdmin;
  const { id } = await props.params;
  // Set by the create form when the event saved but its artwork did not (or did not become the cover).
  const { artwork } = await props.searchParams;
  if (!UUID.test(id)) notFound();

  const event = await loadStaffEvent(supabase, id);
  if (!event) notFound();
  const [photos, { appeals, projects }] = await Promise.all([loadEventPhotos(supabase, id), loadLinkChoices(supabase)]);

  const { data: textRow } = await supabase.from("fundraising_events").select("text_approval").eq("id", id).maybeSingle<{ text_approval: string | null }>();
  const textState = textRow?.text_approval ?? null;

  const initial: EventFields = {
    title: event.title,
    summary: event.summary ?? "",
    description: event.description ?? "",
    eventDate: event.event_date,
    endDate: event.end_date ?? "",
    location: event.location ?? "",
    startTime: toHhmm(event.start_time),
    endTime: toHhmm(event.end_time),
    mapUrl: event.map_url ?? "",
    status: event.status,
    appealId: event.appeal_id ?? "",
    projectFolderId: event.project_folder_id ?? "",
    socialLinks: event.social_links.join("\n"),
  };

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <BackLink href="/management/events">{a.backToList}</BackLink>
        <h1 className="text-2xl font-semibold text-foreground" lang="und">{event.title}</h1>
        <p className="text-sm text-muted">
          {a.status[event.status]} · {event.published ? a.onSite.yes : a.onSite.no}
        </p>
      </div>

      {(artwork === "failed" || artwork === "nocover") && (
        <p role="alert" className="max-w-3xl rounded border border-danger bg-danger/10 px-3 py-2 text-sm text-danger">
          {artwork === "failed" ? a.form.artworkFailed : a.form.artworkNoCover}
        </p>
      )}

      <EventWebsitePanel
        eventId={event.id}
        published={event.published}
        cancelled={event.status === "cancelled"}
        ended={hasEventEnded(event, todayIso())}
        hasCover={photos.some((p) => p.isCover && p.approved)}
        waitingPhotoIds={photos.filter((p) => !p.approved).map((p) => p.attachmentId)}
        textState={textState}
        canApprovePhotos={can(perms, "photos.approve")}
        canApproveText={can(perms, "text.approve")}
      />
      <EventForm mode="edit" eventId={event.id} initial={initial} published={event.published} appeals={appeals} projects={projects} canSeeAppeals={can(perms, "appeal.run")} canSeeProjects={can(perms, "projects.folders", "read")} />
      <EventPhotos eventId={event.id} photos={photos} />
    </main>
  );
}
