"use client";

import { NoteText } from "@/components/NoteText";
import type { NoteTag } from "@/lib/note-tags/text";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, X } from "lucide-react";
import { driveImageUrl } from "@/lib/google/drive-client";
import { deleteProcedureAttachment } from "@/app/residents/[id]/procedures/actions";
import { ActionButton } from "@/components/ActionButton";
import { AttachmentUploader } from "@/components/AttachmentUploader";
import { useConfirm } from "@/components/ConfirmProvider";
import { RowActionButton, RowActionLink } from "@/components/RowAction";
import { ArchiveRecordControl } from "@/components/ArchiveRecordControl";
import { ACTION_ICONS } from "@/components/hub-icons";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { useWriteCall } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { fileKind } from "@/lib/uploads/file-kind";
import { formatDate } from "@/lib/format";

export type ProcedureAttachmentRow = {
  id: string;
  drive_file_id: string;
  file_name: string | null;
};

export type ProcedureRow = {
  id: string;
  date: string;
  notes: string | null;
  /** Residents tagged in the notes (resident_note_tags), shown as links. */
  noteTags?: NoteTag[];
  procedure_types: { name: string } | null;
  clinic_visits: { appointment_date: string; reason: string | null } | null;
  attachments: ProcedureAttachmentRow[];
  /** Files held for this record while Drive is disconnected (#emhld), from record_files_waiting(). */
  filesWaiting?: number;
};

/**
 * The Procedures tab list. Files are normally picked on the form, but a
 * procedure's often arrive after the record does (the clinic sends the
 * X-ray later), so each row can open an uploader in place.
 */
export function ProcedureList({
  residentId,
  procedures,
  canManage = false,
  canEdit = false,
  canArchive = false,
  archived = false,
}: {
  residentId: string;
  procedures: ProcedureRow[];
  /** The login holds the card the attach and remove actions ask. Defaults to false so a caller that forgets offers nothing. */
  canManage?: boolean;
  /** can(perms, "medical.procedures"): the activity updateProcedure asks. Defaults to false. */
  canEdit?: boolean;
  /** can(perms, "medical.archive"): the activity archiveMedicalRecord asks. Defaults to false. */
  canArchive?: boolean;
  /** These rows are archived: only Restore is offered. */
  archived?: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const confirm = useConfirm();
  const remove = useWriteCall();
  const [attachingTo, setAttachingTo] = useState<string | null>(null);

  async function removeAttachment(attachmentId: string, fileName: string) {
    if (!await confirm({ body: t.common.removeFileConfirm(fileName), confirmLabel: t.common.remove })) return;
    startTransition(async () => {
      const result = await remove((id) => deleteProcedureAttachment(residentId, attachmentId, id));
      if (result.ok) router.refresh();
    });
  }

  if (procedures.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
        {t.residents.sections.empty.procedures}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {procedures.map((procedure) => {
        const attaching = attachingTo === procedure.id;
        const typeName = procedure.procedure_types?.name ?? t.procedures.unknownType;
        const subject = `${typeName} · ${formatDate(procedure.date, locale)}`;
        return (
          <li
            key={procedure.id}
            id={`procedure-${procedure.id}`}
            className="flex flex-col gap-2 rounded-lg border border-border bg-surface px-3 py-2"
          >
            {/* #pgfx4 t2: two short lines (name and date; where done and note), files and buttons beside them. */}
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div className="flex min-w-0 flex-1 basis-48 flex-col">
                <span className="text-sm">
                  <span className="font-medium text-foreground">{typeName}</span>
                  <span className="text-muted"> · {formatDate(procedure.date, locale)}</span>
                </span>
                <span className="text-xs text-muted">
                  {procedure.clinic_visits
                    ? t.procedures.linkedVisitLabel(
                        formatDate(procedure.clinic_visits.appointment_date, locale),
                        procedure.clinic_visits.reason ?? t.residents.sections.vetVisitFallback,
                      )
                    : t.procedures.doneAtShelter}
                  {procedure.notes && (
                    <>
                      {" · "}
                      <span className="whitespace-pre-wrap text-foreground">
                        <NoteText text={procedure.notes} tags={procedure.noteTags} />
                      </span>
                    </>
                  )}
                </span>
                {(procedure.filesWaiting ?? 0) > 0 && (
                  <span role="status" className="text-xs text-muted">{t.common.filesWaitingOnRecord(procedure.filesWaiting ?? 0)}</span>
                )}
              </div>
              <div className="flex flex-wrap items-start justify-end gap-2">
                {procedure.attachments.map((attachment) => {
                  const url = driveImageUrl(attachment.drive_file_id);
                  const kind = fileKind(attachment.file_name);
                  const name = attachment.file_name ?? t.procedures.fileFallback;
                  return (
                    <div key={attachment.id} className="group relative overflow-hidden rounded border border-border bg-surface-hover">
                      <a href={url} target="_blank" rel="noreferrer" title={name}>
                        {kind === "image" ? (
                          <img src={driveImageUrl(attachment.drive_file_id, 160)} alt={name} className="h-14 w-14 object-cover" />
                        ) : (
                          <span className="flex h-14 w-14 flex-col items-center justify-center gap-0.5 p-1 text-center text-[10px] text-muted">
                            <FileTypeIcon kind={kind} />
                            <span className="max-w-full truncate">{name}</span>
                          </span>
                        )}
                      </a>
                      {canManage && !archived && (
                        // #pgfx4 t4: shown wherever there is no mouse hover (phone AND iPad); on hover or focus only with a mouse.
                        <div className="absolute right-0.5 top-0.5 [@media(hover:hover)]:hidden [@media(hover:hover)]:group-focus-within:block [@media(hover:hover)]:group-hover:block">
                          <RowActionButton
                            icon={X}
                            tone="overlay"
                            label={t.common.remove}
                            subject={name}
                            disabled={isPending}
                            onClick={() => void removeAttachment(attachment.id, name)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                {canManage && !archived && !attaching && (
                  <RowActionButton icon={Paperclip} label={t.procedures.attachFiles} subject={subject} onClick={() => setAttachingTo(procedure.id)} />
                )}
                {canEdit && !archived && (
                  <RowActionLink href={`/procedures/${procedure.id}/edit`} label={t.common.edit} subject={subject} icon={ACTION_ICONS.edit} />
                )}
                {canArchive && (
                  <ArchiveRecordControl kind="procedure" residentId={residentId} id={procedure.id} archived={archived} subject={subject} />
                )}
              </div>
            </div>

            {canManage && !archived && attaching && (
              <div className="flex flex-col gap-2">
                <AttachmentUploader
                  uploadUrl={`/api/procedures/${procedure.id}/attachments`}
                  dropHere={t.procedures.uploader.dropHere}
                  hint={t.procedures.uploader.hint}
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
            )}
          </li>
        );
      })}
    </ul>
  );
}
