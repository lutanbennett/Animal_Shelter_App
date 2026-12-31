import { formatDate } from "@/lib/format";
import { NoteText } from "@/components/NoteText";
import { can } from "@/lib/permissions/can";
import { loadPhotoShares } from "@/lib/social-shares";
import { PhotoGallery, type PhotoRow } from "@/components/PhotoGallery";
import { type PhotoProvenance } from "@/lib/adoption-updates/options";
import { AdoptionUpdateActions } from "../../adoption-updates/AdoptionUpdateActions";
import { ActionLink } from "@/components/ActionLink";
import { SECTION_ICONS } from "@/components/hub-icons";
import type { SectionContext } from "./types";
import { Placeholder } from "./shared";

const STATUS_CLASS = {
  live: "bg-success/15 text-success",
  waiting: "bg-amber-600/15 text-amber-700 dark:text-amber-400",
  private: "bg-surface-hover text-muted",
} as const;

/** One label per update, matching what public_adoption_updates lists: shared, words approved, an approved non-medical file. */
function updateStatus(u: { share_publicly: boolean; text_approval: string | null }, photos: PhotoRow[]): keyof typeof STATUS_CLASS {
  if (!u.share_publicly || u.text_approval === "private_only") return "private";
  if (u.text_approval !== "public_ok" || photos.some((p) => !p.approved_at && p.approval !== "private_only")) return "waiting";
  return photos.some((p) => p.approved_at && p.sub_folder?.trim().toLowerCase() !== "medical") ? "live" : "private";
}

export async function renderAdoptionUpdatesSection(ctx: SectionContext): Promise<React.ReactNode> {
  const { id, resident, residentState, perms, t, locale, supabase, photoSelect, contactEmbed, noteTags } = ctx;
  // Shown for any resident who has ever been adopted, not only one
  // adopted now: a resident returned to the shelter keeps the news from
  // their time away, and it can still arrive late (0097 leaves where
  // the section shows to the hub; docs/decisions.md, 2026-09-27).
  const [updatesResult, photosResult, adoptCountResult] = await Promise.all([
    supabase
      .from("adoption_updates")
      .select(`id, received_on, channel, note, share_publicly, public_story, text_approval, created_at, sender:${contactEmbed()}`)
      .eq("resident_id", id)
      .order("received_on", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<
        {
          id: string;
          received_on: string;
          channel: string | null;
          note: string | null;
          share_publicly: boolean;
          public_story: string | null;
          text_approval: string | null;
          created_at: string;
          sender: { name: string } | null;
        }[]
      >(),
    supabase
      .from("attachments")
      .select(photoSelect)
      .eq("owner_type", "resident")
      .eq("owner_id", id)
      .not("adoption_update_id", "is", null)
      .order("uploaded_at", { ascending: true })
      .returns<PhotoRow[]>(),
    supabase
      .from("placement_history")
      .select("id", { count: "exact", head: true })
      .eq("resident_id", id)
      .eq("placement_type", "Adopt"),
  ]);
  const updates = updatesResult.data ?? [];
  const photos = photosResult.data ?? [];
  // An adopter's photo can be posted too (0223): the badge shows here, and marking works for the same logins as Photos.
  const shares = await loadPhotoShares(supabase, photos.map((p) => p.id));
  // The same test the table's policies make: photos.resident_manage, and a role that sees all residents.
  const canMarkPosted = can(perms, "photos.resident_manage");
  const canWrite =
    can(perms, "resident.adoption_news") && (adoptCountResult.count ?? 0) > 0;
  const a = t.adoptionUpdates;
  const channelLabel = (code: string) =>
    (a.channels as Record<string, string>)[code] ?? code;
  return (
    <div className="flex flex-col gap-4">
      {canWrite && (
        <div className="flex justify-end">
          <ActionLink
            href={`/residents/${id}/adoption-updates/new`}
            label={a.addUpdate}
            icon={SECTION_ICONS["adoption-updates"]}
            variant="primary"
            iconOnlyOnMobile={false}
          />
        </div>
      )}
      {residentState?.current_status !== "Adopted" && updates.length > 0 && (
        <p className="rounded-lg border border-border bg-surface p-3 text-sm text-muted">
          {a.notAdoptedNow}
        </p>
      )}
      {(updatesResult.error || photosResult.error) && (
        <p className="text-sm text-danger">
          {(updatesResult.error ?? photosResult.error)?.message}
        </p>
      )}
      {updates.length === 0 ? (
        <Placeholder>
          {(adoptCountResult.count ?? 0) > 0 ? a.empty : a.neverAdoptedEmpty}
        </Placeholder>
      ) : (
        <ul className="flex flex-col gap-4">
          {updates.map((update) => {
            const updatePhotos = photos.filter(
              (p) => (p.adoption_update as PhotoProvenance | null)?.id === update.id,
            );
            const status = updateStatus(update, updatePhotos);
            return (
              <li
                key={update.id}
                id={`update-${update.id}`}
                className="flex scroll-mt-6 flex-col gap-3 rounded-lg border border-border bg-surface p-4 text-sm target:ring-2 target:ring-primary/50"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col items-start gap-1">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CLASS[status]}`}>
                      {a.status[status]}
                    </span>
                    <span className="text-xs text-muted">
                      {[
                        formatDate(update.received_on, locale),
                        update.channel && channelLabel(update.channel),
                        update.sender?.name && a.sentBy(update.sender.name),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                  {canWrite && (
                    <AdoptionUpdateActions
                      residentId={id}
                      updateId={update.id}
                      photoCount={updatePhotos.length}
                      subject={formatDate(update.received_on, locale)}
                    />
                  )}
                </div>
                {update.note && (
                  <p className="whitespace-pre-line text-foreground"><NoteText text={update.note} tags={noteTags("adoption_updates", "note", update.id)} /></p>
                )}
                {update.share_publicly && update.public_story && (
                  <p className="whitespace-pre-line rounded border border-border bg-background p-2 text-foreground">{update.public_story}</p>
                )}
                {updatePhotos.length > 0 && (
                  <PhotoGallery
                    residentId={id}
                    photos={updatePhotos}
                    profilePhotoDriveFileId={resident.profile_photo_drive_file_id}
                    shares={shares}
                    canMarkPosted={canMarkPosted}
                    canManage={canMarkPosted}
                    inUpdate
                    canFileToMedical={can(perms, "photos.medical_add") && (can(perms, "photos.resident_add") || can(perms, "photos.resident_manage"))}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
