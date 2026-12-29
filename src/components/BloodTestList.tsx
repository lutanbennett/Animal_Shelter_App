"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, X } from "lucide-react";
import { driveImageUrl } from "@/lib/google/drive-client";
import { deleteBloodTestAttachment, editClosedBloodTestResult } from "@/app/residents/[id]/blood-tests/actions";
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
  attachments: BloodTestAttachmentRow[];
  /** Files held for this record while Drive is disconnected (#emhld), from record_files_waiting(). */
  filesWaiting?: number;
  values?: BloodTestValueRow[];
};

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
      if (result.ok) router.refresh();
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
    <ul className="flex flex-col gap-3">
      {bloodTests.map((test) => {
        const attaching = attachingTo === test.id;
        return (
          <li
            key={test.id}
            id={`blood-test-${test.id}`}
            className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col">
                <span className="font-medium text-foreground">
                  {test.blood_test_types?.name ?? t.bloodTests.unknownType}
                </span>
                <span className="text-xs text-muted">{formatDate(test.date, locale)}</span>
                {test.clinic_visits && (
                  <span className="text-xs text-muted">
                    {t.bloodTests.linkedVisitLabel(
                      formatDate(test.clinic_visits.appointment_date, locale),
                      test.clinic_visits.reason ?? t.residents.sections.vetVisitFallback,
                    )}
                  </span>
                )}
              </div>
            </div>

            <BloodTestValues values={test.values ?? []} />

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

            {test.attachments.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {test.attachments.map((attachment) => {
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
          {(test.filesWaiting ?? 0) > 0 && (
            <p role="status" className="text-xs text-muted">{t.common.filesWaitingOnRecord(test.filesWaiting ?? 0)}</p>
          )}

          {!readOnly && canManage &&
            (attaching ? (
              <div className="flex flex-col gap-2">
                <AttachmentUploader
                  uploadUrl={`/api/blood-tests/${test.id}/attachments`}
                  dropHere={t.bloodTests.uploader.dropHere}
                  hint={t.bloodTests.uploader.hint}
                  onUploaded={() => router.refresh()}
                  onHeld={() => router.refresh()}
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
          </li>
        );
      })}
    </ul>
  );
}
