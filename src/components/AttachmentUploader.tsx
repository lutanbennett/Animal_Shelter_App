"use client";

import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import { useCallback, useRef, useState } from "react";
import { X } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { RowActionButton } from "@/components/RowAction";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

type UploadStatus = "queued" | "uploading" | "done" | "held" | "error";

type QueueItem = {
  key: string;
  file: File;
  progress: number;
  status: UploadStatus;
  error?: string;
};

export type UploadedAttachment = {
  attachmentId: string;
  fileName: string;
  mimeType: string;
  fileUrl: string;
};

// Sequential, not parallel — mirrors PhotoUploader: the upload route does a
// check-then-create when resolving/creating the resident's Drive folder
// tree, so concurrent first uploads for a resident without one yet can each
// see "not found" before either finishes creating it.
const CONCURRENCY = 1;

/**
 * One multipart POST with upload progress (XHR, since fetch can't report
 * it). Exported for useDeferredUploads (DeferredUploads.tsx), which pushes
 * files a form collected before its record existed through the same route.
 */
export function uploadAttachmentFile(
  t: Dictionary,
  uploadUrl: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<{ error?: string; attachment?: UploadedAttachment; /** Set by /api/bills/new: the card it made. */ cardId?: string; /** Set by the event gallery route: the gallery row. */ photoId?: string; /** /api/bills/new kept the file for later: Drive is disconnected (#emhld). */ held?: boolean; /** /api/bills/new kept the card though its photo did not store (#nodoc t39). */ cardKept?: boolean }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const body = JSON.parse(xhr.responseText);
          if (body.held) return resolve({ held: true });
          resolve({
            cardId: body.cardId,
            photoId: body.photoId,
            attachment: {
              attachmentId: body.attachmentId,
              fileName: body.fileName,
              mimeType: body.mimeType,
              fileUrl: body.fileUrl,
            },
          });
        } catch {
          resolve({ error: t.photos.uploader.uploadFailed(xhr.status) });
        }
        return;
      }
      try {
        const body = JSON.parse(xhr.responseText);
        const words = body.error ?? t.photos.uploader.uploadFailed(xhr.status);
        if (body.cardKept) return resolve({ error: `${words} ${t.bills.page.cardKept}`, cardId: body.cardId, cardKept: true });
        resolve({ error: words });
      } catch {
        resolve({ error: t.photos.uploader.uploadFailed(xhr.status) });
      }
    };

    xhr.onerror = () => resolve({ error: t.photos.uploader.networkError });

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}

/**
 * Drop zone + queue for attaching images and PDFs to a medical record (a
 * blood test's lab scan, a procedure's X-ray). The record's own upload
 * route — `/api/blood-tests/[id]/attachments`, `/api/procedures/[id]/…` —
 * decides where the file lands in Drive and which owner it's recorded
 * against; this component only knows the URL. The drop-zone wording is
 * passed in because each record type reads differently.
 */
export function AttachmentUploader({
  uploadUrl,
  dropHere,
  hint,
  onUploaded,
  onHeld,
  holds = false,
  shrink = false,
  uploadVideo,
  onVideoDone,
}: {
  /** These are ordinary photos, so a large one is shrunk first. Defaults to false: a bill or medical paperwork must never be. */
  shrink?: boolean;
  /** POST target that accepts a multipart `file` and returns the attachment. */
  uploadUrl: string;
  dropHere: string;
  hint: string;
  onUploaded?: (attachment: UploadedAttachment) => void;
  /** The route holds the file while the shelter's Drive is disconnected (#emhld t18), so the control stays usable then. Defaults to false: a control whose route cannot hold stays greyed. */
  holds?: boolean;
  /** Called when a file was held rather than filed, so the page can show the waiting count. */
  onHeld?: () => void;
  /** When given, videos are taken too and sent by this (straight to Drive, lib/uploads/resumable-video.ts), not to uploadUrl. */
  uploadVideo?: (file: File, onProgress: (percent: number) => void) => Promise<{ error?: string }>;
  /** Called after a video is saved (there is no UploadedAttachment for one). */
  onVideoDone?: () => void;
}) {
  const storage0 = usePhotoStorage();
  const storage = { ...storage0, usable: storage0.usable || (holds && storage0.holding) };
  const { t } = useI18n();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const updateItem = useCallback((key: string, patch: Partial<QueueItem>) => {
    setQueue((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }, []);

  const runQueue = useCallback(
    async (items: QueueItem[]) => {
      let index = 0;

      async function worker() {
        while (index < items.length) {
          const item = items[index];
          index += 1;
          updateItem(item.key, { status: "uploading" });
          const onProgress = (progress: number) => updateItem(item.key, { progress });
          let result: Awaited<ReturnType<typeof uploadAttachmentFile>>;
          if (uploadVideo && item.file.type.startsWith("video/")) {
            result = await uploadVideo(item.file, onProgress);
          } else {
            result = await uploadAttachmentFile(t, uploadUrl, shrink ? await shrinkPhoto(item.file) : item.file, onProgress);
          }
          if (result.error) {
            updateItem(item.key, { status: "error", error: result.error });
          } else if (result.held) {
            updateItem(item.key, { status: "held", progress: 100 });
            onHeld?.();
          } else {
            updateItem(item.key, { status: "done", progress: 100 });
            if (result.attachment) onUploaded?.(result.attachment);
            else if (uploadVideo && item.file.type.startsWith("video/")) onVideoDone?.();
          }
        }
      }

      await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker),
      );
    },
    [uploadUrl, uploadVideo, onVideoDone, onUploaded, onHeld, shrink, t, updateItem],
  );

  const addFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const files = Array.from(fileList).filter(
        (f) => f.type.startsWith("image/") || f.type === "application/pdf" || (!!uploadVideo && f.type.startsWith("video/")),
      );
      const items: QueueItem[] = files.map((file) => ({
        key: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        progress: 0,
        status: "queued",
      }));
      if (items.length === 0) return;
      setQueue((prev) => [...prev, ...items]);
      runQueue(items);
    },
    [runQueue, uploadVideo],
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
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (storage.usable) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (storage.usable) addFiles(e.dataTransfer.files);
        }}
        aria-disabled={!storage.usable}
        className={`${storage.usable ? "cursor-pointer" : "cursor-not-allowed opacity-60"} flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed p-8 text-center transition ${
          dragActive
            ? "border-primary bg-primary/10"
            : "border-border bg-surface hover:bg-surface-hover"
        }`}
      >
        <span className="text-sm font-medium text-foreground">{dropHere}</span>
        <span className="text-xs text-muted">{hint}</span>
        <PhotoStorageNotice holds={holds} file />
        <input disabled={!storage.usable}
          ref={inputRef}
          type="file"
          accept={uploadVideo ? "image/*,application/pdf,video/mp4,video/quicktime" : "image/*,application/pdf"}
          multiple
          hidden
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
              ) : item.status === "held" ? (
                <span className="text-xs font-medium text-muted">{t.common.fileHeldNow}</span>
              ) : item.status === "done" ? (
                <span className="text-xs font-medium text-success">
                  {t.photos.uploader.done}
                </span>
              ) : (
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-hover">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
