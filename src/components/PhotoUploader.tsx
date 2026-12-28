"use client";

import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { RowActionButton } from "@/components/RowAction";
import { photoFolderLabel } from "@/lib/i18n/enum-labels";
import { PHOTO_CATEGORIES, type PhotoCategory } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { todayIso } from "@/lib/format";
import { DateInput } from "@/components/DateInput";
import { uploadResidentVideo } from "@/lib/uploads/resumable-video";
import { MAX_VIDEO_BYTES, VIDEO_MIME_TYPES } from "@/lib/uploads/limits";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

type UploadStatus = "queued" | "uploading" | "done" | "error";

type QueueItem = {
  key: string;
  file: File;
  dateTaken: string;
  category: PhotoCategory;
  progress: number;
  status: UploadStatus;
  error?: string;
  warning?: string;
  /** A video whose connection dropped and is being picked up again. */
  retrying?: boolean;
};

// Sequential, not parallel: the upload route does a check-then-create when
// resolving/creating the resident's Drive folder tree. Concurrent uploads
// for a resident that doesn't have a Drive folder yet can each see "not
// found" before any of them finish creating it, producing duplicate
// folders. Uploading one at a time means every upload after the first
// reuses the folder the first one just created/cached.
const CONCURRENCY = 1;

/**
 * Sends one photo to the resident photo route. `fields` is the rest of the
 * form: dateTaken plus either a category or, for a photo an adopter sent,
 * adoptionUpdateId (AdoptionUpdateForm) — one route for both.
 */
export function uploadResidentPhoto(
  t: Dictionary,
  residentId: string,
  file: File,
  fields: Record<string, string>,
  onProgress: (percent: number) => void,
  /** The Head of Medical files through her own route (/api/medical/...), a Shelter-only login through /api/photos/shelter; everyone else through the default. */
  route: "staff" | "medical" | "shelter" | "adopter" = "staff",
): Promise<{ error?: string; archiveWarning?: string; held?: boolean }> {
  // The Medical folder may hold paperwork, which goes up whole.
  const medical = route === "medical" || fields.category === "Medical";
  const ready = medical ? Promise.resolve(file) : shrinkPhoto(file);
  return ready.then((photo) => new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      route === "adopter"
        ? "/adopter-update/media/photo"
        : route === "medical"
        ? `/api/medical/residents/${residentId}/photos`
        : route === "shelter"
          ? `/api/photos/shelter/${residentId}`
          : `/api/residents/${residentId}/photos`,
    );

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const body = JSON.parse(xhr.responseText);
          resolve({ archiveWarning: body.archiveWarning, held: body.held === true });
        } catch {
          resolve({});
        }
        return;
      }
      try {
        const body = JSON.parse(xhr.responseText);
        resolve({ error: body.error ?? t.photos.uploader.uploadFailed(xhr.status) });
      } catch {
        resolve({ error: t.photos.uploader.uploadFailed(xhr.status) });
      }
    };

    xhr.onerror = () => resolve({ error: t.photos.uploader.networkError });

    const formData = new FormData();
    formData.append("file", photo);
    for (const [key, value] of Object.entries(fields)) formData.append(key, value);
    xhr.send(formData);
  }));
}

export function PhotoUploader({
  residentId,
  categories = PHOTO_CATEGORIES,
  canSeeMedical = false,
}: {
  residentId: string;
  /** May this login read the Medical folder (photos.resident_medical)? Defaults to false: a Medical photo is then filed but never shown back, and the form says so. */
  canSeeMedical?: boolean;
  /**
   * The folders this user may file into (photoCategoriesForRole). With one
   * (a doctor: Medical) there is no picker — the form says where the photos
   * go. The upload route refuses any other folder regardless.
   */
  categories?: readonly PhotoCategory[];
}) {
  const storage0 = usePhotoStorage();
  // Disconnected (not never connected): a photo is held by the route; a video is not (it goes to Drive in chunks), so it is refused below (#emhld t21).
  const storage = { ...storage0, usable: storage0.usable || storage0.holding };
  const router = useRouter();
  const { t } = useI18n();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [dateTaken, setDateTaken] = useState(todayIso);
  const onlyFolder = categories.length === 1 ? categories[0] : null;
  // Empty by default when there is a choice, deliberately — a photo dropped
  // in before picking a folder should be rejected, not silently filed under
  // a guessed default. With one valid folder there is nothing to guess.
  const [category, setCategory] = useState<PhotoCategory | "">(onlyFolder ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const canUpload = storage.usable && category !== "" && dateTaken !== "";

  const updateItem = useCallback((key: string, patch: Partial<QueueItem>) => {
    setQueue((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }, []);

  const runQueue = useCallback(
    async (items: QueueItem[]) => {
      let index = 0;
      let refreshNeeded = false;

      async function worker() {
        while (index < items.length) {
          const item = items[index];
          index += 1;
          updateItem(item.key, { status: "uploading" });
          // A video goes to Drive in chunks, not through the app (resumable-video.ts); a photo as before.
          const result = VIDEO_MIME_TYPES.has(item.file.type)
            ? await uploadResidentVideo(
                t,
                residentId,
                item.file,
                { dateTaken: item.dateTaken, category: item.category },
                (progress) => updateItem(item.key, { progress }),
                (retrying) => updateItem(item.key, { retrying }),
              )
            : await uploadResidentPhoto(
                t,
                residentId,
                item.file,
                { dateTaken: item.dateTaken, category: item.category },
                (progress) => updateItem(item.key, { progress }),
              );
          if (result.error) {
            updateItem(item.key, { status: "error", error: result.error });
          } else {
            updateItem(item.key, {
              status: "done",
              progress: 100,
              warning: (result as { held?: boolean }).held ? t.common.fileHeldNow : (result as { archiveWarning?: string }).archiveWarning,
            });
            refreshNeeded = true;
          }
        }
      }

      await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker),
      );

      if (refreshNeeded) router.refresh();
    },
    [residentId, router, t, updateItem],
  );

  const addFiles = useCallback(
    (fileList: FileList | null) => {
      if (!canUpload || !fileList || fileList.length === 0) return;
      const files = Array.from(fileList).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
      const items: QueueItem[] = files.map((file) => {
        const isVideo = file.type.startsWith("video/");
        // Refused here, before any bytes move, with the same sentences the route would answer.
        const refusal = isVideo && !storage0.usable
          ? t.common.videoNeedsDrive
          : !isVideo
          ? undefined
          : !VIDEO_MIME_TYPES.has(file.type)
            ? t.photos.videos.errors.wrongType(file.name)
            : file.size > MAX_VIDEO_BYTES
              ? t.photos.videos.errors.tooBig(file.name)
              : undefined;
        return {
          key: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
          file,
          dateTaken,
          category: category as PhotoCategory,
          progress: 0,
          status: refusal ? ("error" as const) : ("queued" as const),
          error: refusal,
        };
      });
      if (items.length === 0) return;
      setQueue((prev) => [...prev, ...items]);
      runQueue(items.filter((item) => item.status === "queued"));
    },
    [runQueue, dateTaken, category, canUpload, t, storage0.usable],
  );

  function retry(item: QueueItem) {
    updateItem(item.key, { status: "queued", progress: 0, error: undefined });
    runQueue([item]);
  }

  function dismiss(key: string) {
    setQueue((prev) => prev.filter((item) => item.key !== key));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="photo-date-taken" className="text-sm font-medium text-muted">
            {t.photos.uploader.dateTaken}
          </label>
          <DateInput
            id="photo-date-taken"
            value={dateTaken}
            max={todayIso()}
            onChange={(e) => setDateTaken(e.target.value)}
            className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
          />
        </div>
        {onlyFolder ? (
          <p className="pb-2 text-sm text-foreground">
            {t.photos.uploader.goesIn(photoFolderLabel(t, onlyFolder))}
          </p>
        ) : (
        <>
        <div className="flex flex-col gap-1">
          <label htmlFor="photo-category" className="text-sm font-medium text-muted">
            {t.photos.uploader.folder}
          </label>
          <select
            id="photo-category"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value as PhotoCategory)}
            className={`rounded border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40 ${
              category === "" ? "border-danger" : "border-border focus:border-primary"
            }`}
          >
            <option value="" disabled>
              {t.photos.uploader.selectFolder}
            </option>
            {categories.map((option) => (
              <option key={option} value={option}>
                {photoFolderLabel(t, option)}
              </option>
            ))}
          </select>
        </div>
        <p className="pb-2 text-xs text-muted">
          {t.photos.uploader.folderHint}{" "}
          {category === "" ? null : category === "Medical"
            ? canSeeMedical
              ? t.photos.uploader.privateNote
              : `${t.photos.uploader.privateNote} ${t.photos.uploader.medicalNotShownBack}`
            : t.photos.uploader.publicNote}
        </p>
        </>
        )}
      </div>

      <div
        onClick={() => canUpload && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (canUpload) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          addFiles(e.dataTransfer.files);
        }}
        aria-disabled={!canUpload}
        className={`flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed p-8 text-center transition ${
          !canUpload
            ? "cursor-not-allowed border-border bg-surface opacity-60"
            : dragActive
              ? "cursor-pointer border-primary bg-primary/10"
              : "cursor-pointer border-border bg-surface hover:bg-surface-hover"
        }`}
      >
        <span className="text-sm font-medium text-foreground">
          {canUpload || !storage.usable
            ? t.photos.videos.dropHere
            : t.photos.uploader.selectFolderFirst}
        </span>
        <span className="text-xs text-muted">
          {t.photos.uploader.multipleHint}
        </span>
        <span className="text-xs text-muted">{t.photos.videos.hint}</span>
        <PhotoStorageNotice holds file />
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/mp4,video/quicktime"
          multiple
          hidden
          disabled={!canUpload}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {queue.length > 0 && (
        <ul className="flex flex-col gap-2">
          {queue.map((item) => (
            <li
              key={item.key}
              className="flex items-center gap-3 rounded border border-border bg-surface px-3 py-2 text-sm"
            >
              <span className="flex-1 truncate text-foreground">
                {item.file.name}
              </span>
              {item.status === "error" ? (
                <>
                  <span className="text-xs text-danger">{item.error}</span>
                  <ActionButton icon={ACTION_ICONS.refresh} compact onClick={() => retry(item)}>
                    {t.common.retry}
                  </ActionButton>
                  <RowActionButton
                    icon={X}
                    label={t.common.dismiss}
                    subject={item.file.name}
                    onClick={() => dismiss(item.key)}
                  />
                </>
              ) : item.status === "done" ? (
                item.warning ? (
                  <span className="text-xs text-danger">{item.warning}</span>
                ) : (
                  <span className="text-xs font-medium text-success">
                    {item.category === "Medical" && !canSeeMedical ? t.photos.uploader.doneMedicalHidden : t.photos.uploader.done}
                  </span>
                )
              ) : (
                <>
                  {item.retrying ? (
                    <span className="text-xs text-muted">{t.photos.videos.retrying}</span>
                  ) : VIDEO_MIME_TYPES.has(item.file.type) ? (
                    <span className="text-xs text-muted">
                      {item.progress >= 100 ? t.photos.videos.finishing : t.photos.videos.uploadingVideo(item.progress)}
                    </span>
                  ) : null}
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-hover">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
