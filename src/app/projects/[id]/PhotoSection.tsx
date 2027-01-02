"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { RowActionButton } from "@/components/RowAction";
import { ACTION_ICONS } from "@/components/hub-icons";
import type { ActionResult } from "@/lib/action-result";
import { AttachmentUploader } from "@/components/AttachmentUploader";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { TranslationPanel } from "@/components/TranslationPanel";
import { localizedFromRow } from "@/lib/translations/localize";
import type { TranslationRow } from "@/lib/translations/types";
import { driveImageUrl, videoUrl } from "@/lib/google/drive-client";
import { uploadProjectVideo } from "@/lib/uploads/resumable-video";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { PagePager } from "@/components/PagePager";
import { pageSlice, queuePageCount } from "@/lib/photos/queue-paging";
import { useWriteCall } from "@/lib/use-write-form";
import { fileKind } from "@/lib/uploads/file-kind";
import type { ProjectFolder, ProjectPhoto } from "@/lib/projects/queries";
import { deleteProjectPhoto, setProjectCoverPhoto, updateProjectPhotoCaption } from "../actions";

const inputClass =
  "w-full rounded border border-border bg-background px-2 py-1 text-xs text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * A folder's photos: drop zone (anyone who can add photos), grid with
 * captions, and — for staff — cover selection, caption editing and
 * removal. Volunteers see the grid and the uploader only.
 */
export function PhotoSection({
  folder,
  photos,
  canWrite,
  canPhotos = false,
  canManageTranslations,
  translations,
}: {
  folder: ProjectFolder;
  photos: ProjectPhoto[];
  /** projects.folders: the cover-photo switch, which writes the folder row. */
  canWrite: boolean;
  /** projects.photos: add, remove and caption, the activity the upload route and the attachments policies ask (0314/0316). */
  canPhotos?: boolean;
  /** Admin/management: may write and approve the other-language captions. */
  canManageTranslations: boolean;
  /** The photos' caption rows in `translations` (0056). */
  translations: TranslationRow[];
}) {
  const { t, locale } = useI18n();
  const p = t.projects.photos;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // 20 tiles a page (#phstd t5): 182 photos on one project drew 182 pictures at once.
  const [page, setPage] = useState(1);
  const shownPage = Math.min(page, queuePageCount(photos.length));
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ProjectPhoto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // One per action: an id kept from an unknown caption save sent to another action is refused by claim_write_request().
  const saveCaption = useWriteCall();
  const saveCover = useWriteCall();
  const saveDelete = useWriteCall();

  function run(action: () => Promise<ActionResult>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      after?.();
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">
          {p.heading} <span className="text-sm text-muted">({photos.length})</span>
        </h2>
        {canPhotos && (
          <ActionButton icon={open ? ACTION_ICONS.clear : ACTION_ICONS.add} onClick={() => setOpen((v) => !v)}>
            {open ? t.common.close : p.add}
          </ActionButton>
        )}
      </div>

      {open && canPhotos && (
        <AttachmentUploader
          shrink
          uploadUrl={`/api/projects/${folder.id}/photos`}
          dropHere={t.photos.videos.dropHere}
          hint={`${p.dropHint} ${t.photos.videos.hint}`}
          onUploaded={() => router.refresh()}
          uploadVideo={(file, onProgress) => uploadProjectVideo(t, folder.id, file, onProgress, () => {})}
          onVideoDone={() => router.refresh()}
        />
      )}

      {error && <p className="text-sm text-danger">{error}</p>}

      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {pageSlice(photos, shownPage).map((photo) => {
            const url = driveImageUrl(photo.drive_file_id);
            const isVideo = photo.media_kind === "video";
            const kind = isVideo ? "video" : fileKind(photo.file_name);
            const isCover = folder.cover_attachment_id === photo.id;
            const captionTranslation = translations.find((row) => row.row_id === photo.id) ?? null;
            const caption = localizedFromRow(locale, photo.caption, captionTranslation) || null;
            return (
              <figure
                key={photo.id}
                className="group flex flex-col overflow-hidden rounded border border-border bg-surface"
              >
                <div className="relative">
                  {isVideo ? (
                    <video
                      src={videoUrl(photo.drive_file_id)}
                      poster={driveImageUrl(photo.drive_file_id, 400)}
                      aria-label={t.photos.videos.videoAlt(caption ?? photo.file_name ?? t.photos.videos.videoFallback)}
                      controls
                      playsInline
                      preload="none"
                      className="aspect-square w-full bg-black object-contain"
                    >
                      {t.photos.videos.cannotPlay}
                    </video>
                  ) : (
                  <a href={url} target="_blank" rel="noreferrer">
                    {kind === "image" ? (
                      <img
                        src={driveImageUrl(photo.drive_file_id, 400)}
                        alt={caption ?? photo.file_name ?? p.fileFallback}
                        loading="lazy"
                        className="aspect-square w-full object-cover"
                      />
                    ) : (
                      <span className="flex aspect-square w-full flex-col items-center justify-center gap-1 p-2 text-center text-xs text-muted">
                        <FileTypeIcon kind={kind === "video" ? "other" : kind} />
                        <span className="line-clamp-2 break-all">
                          {photo.file_name ?? p.fileFallback}
                        </span>
                      </span>
                    )}
                  </a>
                  )}
                  {isCover && (
                    <span className="absolute left-1 top-1 flex items-center gap-1 rounded-full bg-primary/90 px-2 py-0.5 text-xs font-medium text-primary-foreground">
                      <Star aria-hidden="true" className="h-3 w-3" />
                      {p.cover}
                    </span>
                  )}
                  {canPhotos && (
                    <div className="absolute right-1 top-1 md:hidden md:group-hover:block">
                      <RowActionButton
                        icon={Trash2}
                        tone="overlay"
                        label={p.remove}
                        subject={photo.file_name ?? undefined}
                        disabled={isPending}
                        onClick={() => setRemoving(photo)}
                      />
                    </div>
                  )}
                </div>

                <figcaption className="flex flex-col gap-1 p-2">
                  {!photo.approved_at && (
                    <span className="text-xs font-medium text-muted">{photo.private_only_at ? p.keptPrivate : p.waiting}</span>
                  )}
                  {editing === photo.id ? (
                    <form
                      className="flex flex-col gap-1"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const formData = new FormData(e.currentTarget);
                        run(
                          () => saveCaption((requestId) => updateProjectPhotoCaption(folder.id, photo.id, formData, requestId)),
                          () => setEditing(null),
                        );
                      }}
                    >
                      <input
                        name="caption"
                        defaultValue={photo.caption ?? ""}
                        placeholder={p.caption}
                        autoFocus
                        maxLength={300}
                        className={inputClass}
                      />
                      <div className="flex justify-end gap-1">
                        <ActionButton icon={ACTION_ICONS.clear} compact onClick={() => setEditing(null)} disabled={isPending}>
                          {t.common.cancel}
                        </ActionButton>
                        <ActionButton type="submit" icon={ACTION_ICONS.save} variant="primary" compact disabled={isPending}>
                          {t.common.save}
                        </ActionButton>
                      </div>
                    </form>
                  ) : (
                    <>
                      {caption ? (
                        <span className="line-clamp-2 text-xs text-foreground">{caption}</span>
                      ) : canPhotos ? (
                        <span className="text-xs text-muted">{p.captionPlaceholder}</span>
                      ) : null}
                      {(canPhotos || canWrite) && (
                        <span className="flex flex-wrap gap-2">
                          {canPhotos && (
                            <RowActionButton
                              icon={caption ? ACTION_ICONS.edit : ACTION_ICONS.add}
                              label={caption ? p.editCaption : p.captionPlaceholder}
                              subject={caption ?? photo.file_name ?? p.fileFallback}
                              onClick={() => setEditing(photo.id)}
                            />
                          )}
                          {canWrite && kind === "image" && (
                            <RowActionButton
                              icon={ACTION_ICONS.makeStandard}
                              label={isCover ? p.clearCover : p.setCover}
                              subject={caption ?? photo.file_name ?? p.fileFallback}
                              disabled={isPending}
                              onClick={() =>
                                run(() => saveCover((requestId) => setProjectCoverPhoto(folder.id, isCover ? null : photo.id, requestId)))
                              }
                            />
                          )}
                        </span>
                      )}
                      {captionTranslation && canManageTranslations && (
                        <TranslationPanel
                          key={captionTranslation.id + captionTranslation.updated_at}
                          row={captionTranslation}
                          canManage={canManageTranslations}
                          recordPath={`/projects/${folder.id}`}
                        />
                      )}
                    </>
                  )}
                </figcaption>
              </figure>
            );
          })}
        </div>
      ) : (
        <p className="rounded border border-dashed border-border px-4 py-5 text-center text-sm text-muted">
          {p.empty}
        </p>
      )}
      <PagePager page={shownPage} total={photos.length} onPage={setPage} label={p.heading} />

      <ConfirmDialog
        open={removing !== null}
        title={p.remove}
        body={p.removeConfirm}
        confirmLabel={t.common.remove}
        pending={isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          run(() => saveDelete((requestId) => deleteProjectPhoto(folder.id, removing.id, requestId)), () => setRemoving(null));
        }}
      />
    </section>
  );
}
