"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { uploadAttachmentFile } from "@/components/AttachmentUploader";
import { useConfirm } from "@/components/ConfirmProvider";
import { DateInput } from "@/components/DateInput";
import { PhotoViewer } from "@/components/PhotoViewer";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { driveImageUrl } from "@/lib/google/drive-client";
import { removeVisitReport } from "./report-actions";
import { WRITE_REQUEST_FIELD } from "@/lib/write-requests";
import { useWriteCall } from "@/lib/use-write-form";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

export type ReportPage = { id: string; driveFileId: string; name: string; isPdf: boolean; caption: string | null };

/**
 * The doctor's report on a visit: pages as thumbnails (photos open in the shared PhotoViewer; a PDF
 * cannot be shown there, so it opens in its own tab), with Add report and Remove for those who may.
 */
export function ReportSection({
  visitId,
  pages,
  defaultDate,
  canEdit,
  prescribeHref,
  waiting = 0,
}: {
  visitId: string;
  pages: ReportPage[];
  defaultDate: string;
  canEdit: boolean;
  /** Set only for a login that may add a prescription to a living resident; the page id is appended. */
  prescribeHref?: string;
  /** Pages held for this visit while Drive is disconnected; the drain adds them (#emhld t7). */
  waiting?: number;
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const r = t.vetVisits.record.reports;
  const router = useRouter();
  const confirm = useConfirm();
  const inputRef = useRef<HTMLInputElement>(null);
  const removeReport = useWriteCall();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState(0);
  const canAdd = storage.usable || storage.holding;
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [viewing, setViewing] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  const images = pages.filter((p) => !p.isPdf);

  const add = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    setHeld(0);
    let kept = 0;
    const q = new URLSearchParams({ date });
    if (note.trim()) q.set("note", note.trim());
    for (const file of files) {
      const result = await uploadAttachmentFile(t, `/api/clinic-visits/${visitId}/report?${q}`, file, () => {});
      if (result.error) setError(result.error);
      else if (result.held) kept += 1;
    }
    setHeld(kept);
    setBusy(false);
    setNote("");
    router.refresh();
  };

  const remove = async (page: ReportPage) => {
    if (!(await confirm({ body: r.removeConfirm, confirmLabel: r.remove }))) return;
    startTransition(async () => {
      const result = await removeReport((requestId) => {
        const form = new FormData();
        form.set(WRITE_REQUEST_FIELD, requestId);
        return removeVisitReport(visitId, page.id, form);
      });
      if (!result.ok) setError(result.error ?? r.removeFailed);
      else router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {pages.length === 0 ? (
        <p className="text-sm text-muted">{r.none}</p>
      ) : (
        <ul className="flex flex-wrap gap-3">
          {pages.map((p) => (
            <li key={p.id} className="flex w-24 flex-col gap-1">
              {p.isPdf ? (
                <a
                  href={driveImageUrl(p.driveFileId)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${r.pdf}: ${p.name}`}
                  className="flex h-28 w-24 flex-col items-center justify-center gap-1 rounded border border-border bg-surface-hover text-muted"
                >
                  <FileText aria-hidden="true" className="h-8 w-8" />
                  <span className="text-xs">{r.pdf}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setViewing(images.findIndex((i) => i.id === p.id))}
                  aria-label={r.alt}
                  className="h-28 w-24 overflow-hidden rounded border border-border bg-surface-hover"
                >
                  <img src={driveImageUrl(p.driveFileId, 400)} alt={r.alt} className="h-full w-full object-cover" />
                </button>
              )}
              {p.caption && <span className="text-xs text-muted">{p.caption}</span>}
              {prescribeHref && (
                <Link href={`${prescribeHref}${p.id}`} className="inline-flex min-h-11 items-center text-xs font-medium text-primary hover:underline md:min-h-0">
                  {r.addPrescription}
                </Link>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void remove(p)}
                  className="min-h-11 text-left text-xs font-medium text-danger hover:underline md:min-h-0"
                >
                  {r.remove}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <div className="flex max-w-md flex-col gap-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">{r.dateLabel}</span>
            <DateInput value={date} onChange={(e) => setDate(e.target.value)} className="min-h-11 rounded border border-border bg-surface px-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">{r.noteLabel}</span>
            <input type="text" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="min-h-11 rounded border border-border bg-surface px-2" />
          </label>
          <div>
            <ActionButton compact icon={ACTION_ICONS.uploadImage} disabled={!canAdd || busy} onClick={() => inputRef.current?.click()}>
              {busy ? t.common.saving : pages.length > 0 ? r.addAnother : r.add}
            </ActionButton>
          </div>
          <PhotoStorageNotice holds record />
          <input disabled={!canAdd}
            ref={inputRef}
            type="file"
            accept="image/*,application/pdf"
            multiple
            hidden
            onChange={(e) => {
              void add(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      )}
      {(waiting > 0 || held > 0) && (
        <p role="status" className="text-sm text-muted">
          {held > 0 ? r.heldNow(held) : r.waiting(waiting)}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {viewing !== null && viewing >= 0 && (
        <PhotoViewer
          photos={images.map((i) => ({ drive_file_id: i.driveFileId, file_name: i.name }))}
          startIndex={viewing}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}
