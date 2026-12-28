"use client";

import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import { useCallback, useRef, useState, type ReactNode, type RefObject } from "react";
import Link from "@/components/Link";
import { Camera, X } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { uploadAttachmentFile } from "@/components/AttachmentUploader";
import { ACTION_ICONS } from "@/components/hub-icons";
import { RowActionButton } from "@/components/RowAction";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { fileKind } from "@/lib/uploads/file-kind";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

export type PendingFile = {
  key: string;
  file: File;
  /** Object URL for an image thumbnail; null for PDFs. */
  previewUrl: string | null;
  progress: number;
  status: "queued" | "uploading" | "done" | "held" | "error";
  error?: string;
};

/**
 * Files picked on a form before the record they belong to exists. The form
 * collects them with `addFiles`, saves its details, and then calls
 * `upload(url)` with the new record's attachment route; each file is posted
 * one at a time with progress, and a failed one can be retried by passing
 * it back to `upload` on its own. Sequential on purpose — see the
 * CONCURRENCY note in AttachmentUploader: the routes do a check-then-create
 * on the Drive folder, which isn't safe for two first uploads at once.
 *
 * Only images and PDFs are accepted; anything else dropped in is ignored.
 */
export function useDeferredUploads({
  shrink = false,
}: {
  /** These are ordinary photos, so a large one is shrunk first. Defaults to false: a bill or medical paperwork must never be. */
  shrink?: boolean;
} = {}) {
  const { t } = useI18n();
  const [files, setFiles] = useState<PendingFile[]>([]);

  const addFiles = useCallback((list: FileList | null) => {
    if (!list) return;
    const accepted = Array.from(list).filter(
      (file) => file.type.startsWith("image/") || file.type === "application/pdf",
    );
    setFiles((prev) => [
      ...prev,
      ...accepted.map((file) => ({
        key: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
        progress: 0,
        status: "queued" as const,
      })),
    ]);
  }, []);

  const removeFile = useCallback((key: string) => {
    setFiles((prev) => {
      const target = prev.find((item) => item.key === key);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.key !== key);
    });
  }, []);

  const patchFile = useCallback((key: string, patch: Partial<PendingFile>) => {
    setFiles((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }, []);

  /**
   * Push `items` (default: everything still queued) to `uploadUrl` in
   * order. Resolves once they have all either landed or failed; the caller
   * decides what to do when `failed` is true (typically: stay on the page
   * so the user can retry).
   */
  const upload = useCallback(
    async (uploadUrl: string, items?: PendingFile[]): Promise<{ failed: boolean; held: number; errors: string[] }> => {
      const targets = items ?? files.filter((item) => item.status === "queued");
      let failed = false;
      let held = 0;
      const errors: string[] = [];
      for (const item of targets) {
        patchFile(item.key, { status: "uploading", progress: 0, error: undefined });
        const file = shrink ? await shrinkPhoto(item.file) : item.file;
        const result = await uploadAttachmentFile(t, uploadUrl, file, (progress) =>
          patchFile(item.key, { progress }),
        );
        if (result.error) {
          failed = true;
          errors.push(result.error);
          patchFile(item.key, { status: "error", error: result.error });
        } else if (result.held) {
          // Kept for later, not filed: it must never read as saved (#hldrs t2).
          held += 1;
          patchFile(item.key, { status: "held", progress: 100 });
        } else {
          patchFile(item.key, { status: "done", progress: 100 });
        }
      }
      return { failed, held, errors };
    },
    [files, patchFile, shrink, t],
  );

  /** Forget every file (after a save, ready for the next record). */
  const reset = useCallback(() => {
    setFiles((prev) => {
      prev.forEach((item) => item.previewUrl && URL.revokeObjectURL(item.previewUrl));
      return [];
    });
  }, []);

  return {
    files,
    addFiles,
    reset,
    removeFile,
    upload,
    queued: files.filter((item) => item.status === "queued"),
    uploading: files.some((item) => item.status === "uploading"),
    failures: files.filter((item) => item.status === "error"),
    uploadedCount: files.filter((item) => item.status === "done").length,
    heldCount: files.filter((item) => item.status === "held").length,
  };
}

/**
 * The dashed click-or-drop target. Wording is passed in because each record
 * type reads differently ("Drop X-rays…", "Drop photos…").
 */
export function FileDropZone({
  label,
  hint,
  onFiles,
  inputRef,
  holds = false,
}: {
  /** The save route holds the file while Drive is disconnected (#hldrs t2). Defaults to false: a form whose route cannot hold stays greyed. */
  holds?: boolean;
  label: string;
  hint: string;
  onFiles: (list: FileList | null) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const storage0 = usePhotoStorage();
  const storage = { ...storage0, usable: storage0.usable || (holds && storage0.holding) };
  const ownRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? ownRef;
  const [dragActive, setDragActive] = useState(false);

  return (
    <div
      onClick={() => ref.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (storage.usable) setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (storage.usable) onFiles(e.dataTransfer.files);
      }}
      aria-disabled={!storage.usable}
      className={`${storage.usable ? "cursor-pointer" : "cursor-not-allowed opacity-60"} flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed p-6 text-center transition ${
        dragActive
          ? "border-primary bg-primary/10"
          : "border-border bg-surface hover:bg-surface-hover"
      }`}
    >
      <Camera aria-hidden="true" className="h-6 w-6 text-muted" />
      <span className="text-sm font-medium text-foreground">{label}</span>
      <span className="text-xs text-muted">{hint}</span>
      <PhotoStorageNotice holds={holds} file />
      <input disabled={!storage.usable}
        ref={ref}
        type="file"
        accept="image/*,application/pdf"
        multiple
        hidden
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Thumbnail grid of the picked files with per-file progress, error and retry. */
export function PendingFileList({
  files,
  onRemove,
  onRetry,
}: {
  files: PendingFile[];
  /** Removes a still-queued file; null once uploading has started. */
  onRemove: ((key: string) => void) | null;
  onRetry: ((item: PendingFile) => void) | null;
}) {
  const { t } = useI18n();
  if (files.length === 0) return null;

  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {files.map((item) => (
        <li
          key={item.key}
          className="relative flex flex-col overflow-hidden rounded border border-border bg-surface-hover"
        >
          {item.previewUrl ? (
            <img
              src={item.previewUrl}
              alt={item.file.name}
              className="aspect-square w-full object-cover"
            />
          ) : (
            <span className="flex aspect-square w-full flex-col items-center justify-center gap-1 p-2 text-center text-xs text-muted">
              <FileTypeIcon kind={fileKind(item.file.name)} />
              <span className="line-clamp-2 break-all">{item.file.name}</span>
            </span>
          )}
          {item.status === "uploading" && (
            <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${item.progress}%` }}
              />
            </div>
          )}
          {item.status === "done" && (
            <span className="absolute bottom-1 left-1 rounded bg-success px-1.5 text-xs font-medium text-success-foreground">
              {t.photos.uploader.done}
            </span>
          )}
          {item.status === "held" && (
            <span className="absolute bottom-1 left-1 rounded bg-surface px-1.5 text-xs font-medium text-muted">
              {t.uploads.heldBadge}
            </span>
          )}
          {item.status === "error" && (
            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-black/70 p-1.5">
              <span className="line-clamp-2 text-xs text-danger">{item.error}</span>
              {onRetry && (
                // The surface behind it keeps the button readable on the dark overlay.
                <div className="flex rounded bg-surface [&>button]:flex-1">
                  <ActionButton icon={ACTION_ICONS.refresh} compact onClick={() => onRetry(item)}>
                    {t.common.retry}
                  </ActionButton>
                </div>
              )}
            </div>
          )}
          {onRemove && item.status === "queued" && (
            <div className="absolute right-1 top-1">
              <RowActionButton
                icon={X}
                tone="overlay"
                label={t.uploads.removeFile}
                subject={item.file.name}
                onClick={() => onRemove(item.key)}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * What a form shows once its record is saved and the picked files are on
 * their way: the saved message with a running count, then — only if some
 * failed — the retry grid and a way to move on without them. A form that
 * has nothing to upload never renders this; it navigates straight away.
 */
export function UploadProgressPanel({
  saved,
  uploads,
  onRetry,
  continueHref,
  continueLabel,
  labels,
}: {
  saved: ReactNode;
  uploads: ReturnType<typeof useDeferredUploads>;
  onRetry: (item: PendingFile) => void;
  continueHref: string;
  continueLabel: string;
  /** Overrides for a form whose files are all photos, say. */
  labels?: {
    uploading?: (done: number, total: number) => string;
    uploadsFailed?: string;
  };
}) {
  const { t } = useI18n();
  const { files, uploading, failures, uploadedCount, heldCount } = uploads;
  const uploadingLabel = labels?.uploading ?? t.uploads.uploading;
  const failedLabel = labels?.uploadsFailed ?? t.uploads.uploadsFailed;

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="rounded-lg border border-success/40 bg-success/10 p-4 text-sm font-medium text-success">
        {saved}{" "}
        {uploading || (failures.length === 0 && heldCount === 0)
          ? uploadingLabel(uploadedCount, files.length)
          : null}
      </p>
      {!uploading && heldCount > 0 && (
        <p className="text-sm text-muted">{t.uploads.heldSummary(heldCount)} {t.uploads.heldContinue}</p>
      )}
      {!uploading && failures.length > 0 && (
        <p className="text-sm text-danger">{failedLabel}</p>
      )}
      <PendingFileList
        files={files}
        onRemove={null}
        onRetry={!uploading ? onRetry : null}
      />
      {!uploading && (failures.length > 0 || heldCount > 0) && (
        <div>
          <Link
            href={continueHref}
            className="rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            {continueLabel}
          </Link>
        </div>
      )}
    </div>
  );
}
