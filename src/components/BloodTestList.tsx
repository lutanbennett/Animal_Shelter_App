"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, LoaderCircle, Paperclip, X } from "lucide-react";
import { driveImageUrl } from "@/lib/google/drive-client";
import { deleteBloodTestAttachment, editClosedBloodTestResult, loadBloodTestDetail } from "@/app/residents/[id]/blood-tests/actions";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { AttachmentUploader } from "@/components/AttachmentUploader";
import { BloodTestValues, type BloodTestValueRow } from "@/components/BloodTestValues";
import { useConfirm } from "@/components/ConfirmProvider";
import { RowActionButton } from "@/components/RowAction";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { useWriteCall } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { fileKind } from "@/lib/uploads/file-kind";
import { formatDate } from "@/lib/format";

export type BloodTestAttachmentRow = {
  id: string;
  drive_file_id: string;
  file_name: string | null;
};

export type BloodTestRow = {
  id: string;
  date: string;
  results: string | null;
  blood_test_types: { name: string } | null;
  clinic_visits: { appointment_date: string; reason: string | null } | null;
  /** How many saved values are outside their printed range. */
  outOfRange: number;
  hasFile: boolean;
};

/** What is read when a test is opened. */
type Detail = { values: BloodTestValueRow[]; attachments: BloodTestAttachmentRow[]; filesWaiting: number } | { error: string };

/**
 * The Blood Tests tab list. The scan is normally picked on the form, but a
 * lab report that arrives after the test was logged is attached here: each
 * row can open an uploader in place, as the Procedures tab does.
 */
export function BloodTestList({
  residentId,
  bloodTests,
  readOnly = false,
  canManage = false,
}: {
  residentId: string;
  bloodTests: BloodTestRow[];
  /** A closed record (deceased resident): files can be opened, not changed. */
  readOnly?: boolean;
  /** The login holds the card the attach and remove actions ask. Defaults to false so a caller that forgets offers nothing. */
  canManage?: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const confirm = useConfirm();
  const remove = useWriteCall();
  const [attachingTo, setAttachingTo] = useState<string | null>(null);
  const [correcting, setCorrecting] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [correctError, setCorrectError] = useState<string | null>(null);
  const saveResult = useWriteCall();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [details, setDetails] = useState<Record<string, Detail>>({});

  const load = useCallback(async (testId: string) => {
    const result = await loadBloodTestDetail(testId);
    setDetails((d) => ({ ...d, [testId]: result.ok ? result : { error: result.error } }));
  }, []);

  function toggle(testId: string) {
    const next = new Set(open);
    if (next.has(testId)) next.delete(testId);
    else {
      next.add(testId);
      void load(testId);
    }
    setOpen(next);
  }

  // A link to one test (#blood-test-<id>, from a visit's records or the review list) opens it (#pgfx2 t14).
  useEffect(() => {
    const openLinked = () => {
      const testId = /^#blood-test-(.+)$/.exec(window.location.hash)?.[1];
      if (!testId) return;
      setOpen((prev) => new Set(prev).add(testId));
      void load(testId);
      document.getElementById(`blood-test-${testId}`)?.scrollIntoView({ block: "start" });
    };
    openLinked();
    window.addEventListener("hashchange", openLinked);
    return () => window.removeEventListener("hashchange", openLinked);
  }, [load]);

  function saveCorrection(testId: string) {
    setCorrectError(null);
    startTransition(async () => {
      const result = await saveResult((rid) => editClosedBloodTestResult(residentId, testId, draft, rid));
      if (!result.ok) {
        setCorrectError(result.error);
        return;
      }
      setCorrecting(null);
      router.refresh();
    });
  }

  async function removeAttachment(attachmentId: string, fileName: string) {
    if (!await confirm({ body: t.common.removeFileConfirm(fileName), confirmLabel: t.common.remove })) return;
    startTransition(async () => {
      const result = await remove((id) => deleteBloodTestAttachment(residentId, attachmentId, id));
      if (!result.ok) return;
      router.refresh();
      const owner = Object.entries(details).find(([, d]) => "attachments" in d && d.attachments.some((a) => a.id === attachmentId));
      if (owner) await load(owner[0]);
    });
  }

  if (bloodTests.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
        {t.residents.sections.empty.bloodTests}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {bloodTests.map((test) => {
        const attaching = attachingTo === test.id;
        const isOpen = open.has(test.id);
        const detail = details[test.id];
        const loaded = detail && "values" in detail ? detail : null;
        const name = test.blood_test_types?.name ?? t.bloodTests.unknownType;
        const Chevron = isOpen ? ChevronDown : ChevronRight;
        const changed = () => {
          router.refresh();
          void load(test.id);
        };
        return (
          <li
            key={test.id}
            id={`blood-test-${test.id}`}
            className="scroll-mt-24 rounded-lg border border-border bg-surface"
          >
            <button type="button" aria-expanded={isOpen} onClick={() => toggle(test.id)} className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left">
              <Chevron aria-hidden="true" className="h-4 w-4 shrink-0 text-muted" />
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
                <span className="whitespace-nowrap text-xs text-muted">{formatDate(test.date, locale)}</span>
                <span className="font-medium text-foreground">{name}</span>
              </span>
              {test.outOfRange > 0 && <span className="whitespace-nowrap text-xs font-semibold text-danger">{t.bloodTests.outOfRange(test.outOfRange)}</span>}
              {test.hasFile && <Paperclip role="img" aria-label={t.bloodTests.hasFile} className="h-4 w-4 shrink-0 text-muted" />}
            </button>
            {isOpen && (
            <div className="flex flex-col gap-3 border-t border-border p-4">
            {test.clinic_visits && (
              <span className="text-xs text-muted">
                {t.bloodTests.linkedVisitLabel(
                  formatDate(test.clinic_visits.appointment_date, locale),
                  test.clinic_visits.reason ?? t.residents.sections.vetVisitFallback,
                )}
              </span>
            )}
            {!detail && (
              <span role="status" className="flex items-center gap-2 text-sm text-muted">
                <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
                {t.common.loading}
              </span>
            )}
            {detail && "error" in detail && <p role="alert" className="text-sm text-danger">{detail.error}</p>}
            <BloodTestValues values={loaded?.values ?? []} />

            {correcting === test.id ? (
              <form
                className="flex w-full max-w-md flex-col gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveCorrection(test.id);
                }}
              >
                <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                  {t.bloodTests.correctResultLabel}
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={5}
                    autoFocus
                    className="w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary"
                  />
                </label>
                <p className="text-xs text-muted">{t.bloodTests.correctResultExplain}</p>
                {correctError && <p className="text-xs text-danger">{correctError}</p>}
                <div className="flex gap-2">
                  <ActionButton type="submit" icon={ACTION_ICONS.save} variant="primary" compact disabled={isPending}>
                    {t.bloodTests.correctResultSave}
                  </ActionButton>
                  <ActionButton icon={X} compact disabled={isPending} onClick={() => setCorrecting(null)}>
                    {t.common.cancel}
                  </ActionButton>
                </div>
              </form>
            ) : (
              <>
                {test.results && (
                  <p className="whitespace-pre-wrap text-sm text-foreground">
                    {test.results}
                  </p>
                )}
                {/* 0320 permits an UPDATE of results only on a closed record; blood_tests_update_perm asks medical.blood_tests. */}
                {readOnly && canManage && (
                  <div className="self-start">
                    <RowActionButton
                      icon={ACTION_ICONS.edit}
                      label={t.bloodTests.correctResult}
                      subject={test.blood_test_types?.name ?? t.bloodTests.unknownType}
                      onClick={() => {
                        setDraft(test.results ?? "");
                        setCorrectError(null);
                        setCorrecting(test.id);
                      }}
                    />
                  </div>
                )}
              </>
            )}

            {!loaded ? null : loaded.attachments.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {loaded.attachments.map((attachment) => {
                  const url = driveImageUrl(attachment.drive_file_id);
                  const kind = fileKind(attachment.file_name);
                  return (
                    <div
                      key={attachment.id}
                      className="group relative overflow-hidden rounded border border-border bg-surface-hover"
                    >
                      <a href={url} target="_blank" rel="noreferrer">
                        {kind === "image" ? (
                          <img
                            src={driveImageUrl(attachment.drive_file_id, 400)}
                            alt={attachment.file_name ?? t.bloodTests.fileFallback}
                            className="h-24 w-24 object-cover"
                          />
                        ) : (
                          <span className="flex h-24 w-24 flex-col items-center justify-center gap-1 p-2 text-center text-xs text-muted">
                            <FileTypeIcon kind={kind} />
                            <span className="max-w-full truncate">
                              {attachment.file_name ?? t.bloodTests.fileFallback}
                            </span>
                          </span>
                        )}
                      </a>
                      {!readOnly && canManage && (
                        // Always shown on a phone (there is no hover); on hover with a mouse.
                        <div className="absolute right-0.5 top-0.5 md:hidden md:group-hover:block">
                          <RowActionButton
                            icon={X}
                            tone="overlay"
                            label={t.common.remove}
                            subject={attachment.file_name ?? t.bloodTests.fileFallback}
                            disabled={isPending}
                            onClick={() =>
                              void removeAttachment(attachment.id, attachment.file_name ?? t.bloodTests.fileFallback)
                            }
                          />
                        </div>
                      )}
                    </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted">{t.bloodTests.noFiles}</p>
          )}
          {(loaded?.filesWaiting ?? 0) > 0 && (
            <p role="status" className="text-xs text-muted">{t.common.filesWaitingOnRecord(loaded?.filesWaiting ?? 0)}</p>
          )}

          {!readOnly && canManage &&
            (attaching ? (
              <div className="flex flex-col gap-2">
                <AttachmentUploader
                  uploadUrl={`/api/blood-tests/${test.id}/attachments`}
                  dropHere={t.bloodTests.uploader.dropHere}
                  hint={t.bloodTests.uploader.hint}
                  onUploaded={changed}
                  onHeld={changed}
                  holds
                />
                <div className="self-start">
                  <ActionButton icon={X} compact onClick={() => setAttachingTo(null)}>
                    {t.common.close}
                  </ActionButton>
                </div>
              </div>
            ) : (
              <div className="self-start">
                <ActionButton icon={Paperclip} compact onClick={() => setAttachingTo(test.id)}>
                  {t.bloodTests.attachFiles}
                </ActionButton>
              </div>
            ))}
            </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
