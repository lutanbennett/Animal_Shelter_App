"use client";

import { labelIn } from "@/lib/i18n/labels";
import type { Payee } from "@/lib/bills/payer";
import { useConfirm } from "@/components/ConfirmProvider";
import { useState, useTransition } from "react";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { CalendarClock, UserRound } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ActionLink } from "@/components/ActionLink";
import { RowActionButton } from "@/components/RowAction";
import { ACTION_ICONS, ENCLOSURE_ICONS } from "@/components/hub-icons";
import { AttachmentUploader } from "@/components/AttachmentUploader";
import { TranslationPanel } from "@/components/TranslationPanel";
import { localizedFromRow } from "@/lib/translations/localize";
import type { TranslationRow } from "@/lib/translations/types";
import { MakeMemeLink } from "@/components/MakeMemeLink";
import { driveImageUrl } from "@/lib/google/drive-client";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { useWriteCall } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { fileKind } from "@/lib/uploads/file-kind";
import { placeName } from "@/lib/enclosures/names";
import { formatBaht, formatDate } from "@/lib/format";
import type {
  MaintenanceAttachment,
  MaintenanceJob,
  MaintenancePhase,
} from "@/lib/maintenance/queries";
import {
  DUE_TONE,
  MAINTENANCE_STATUSES,
  STATUS_TONE,
  dueState,
  maintenanceStatusLabel,
  type MaintenanceStatus,
} from "@/lib/maintenance/status";
import { ZoneDot } from "@/components/ZoneName";
import type { JobBill, JobCard, JobCost } from "@/lib/maintenance/bills";
import { MaintenanceBills } from "./MaintenanceBills";
import {
  deleteMaintenanceAttachment,
  deleteMaintenanceJob,
  setMaintenanceStatus,
} from "../actions";

export function MaintenanceJobView({
  job,
  canWrite,
  canPhotos = false,
  canEnclosure = false,
  canMakeMeme = false,
  filesWaiting = 0,
  canMove,
  canDelete,
  canEnterBill,
  canRecordBill,
  canCorrectBill,
  bills,
  cost,
  billCards,
  payees,
  canManageTranslations,
  translations,
}: {
  job: MaintenanceJob;
  /** Staff/admin: change status and details, remove files. */
  canWrite: boolean;
  canPhotos?: boolean;
  /** facility.enclosures at read: what /enclosures/[id] asks. False draws the name as text. */
  canEnclosure?: boolean;
  canMakeMeme?: boolean;
  /** Photos held while Drive is disconnected, from record_files_waiting() (asks maintenance.photos at read) (#emhld t20). */
  filesWaiting?: number;
  /** maintenance.progress: the status buttons. */
  canMove: boolean;
  canDelete: boolean;
  /** bills.all: enters a final bill. Without it, `bills` is empty and `cost` null. */
  canEnterBill: boolean;
  /** bills.record: photographs a receipt for review. */
  canRecordBill: boolean;
  /** bills.correct. */
  canCorrectBill: boolean;
  bills: JobBill[];
  cost: JobCost | null;
  billCards: JobCard[];
  payees: Payee[];
  /** Admin/management: may write and approve the other-language text. */
  canManageTranslations: boolean;
  /** The job's title and description rows in `translations` (0057). */
  translations: TranslationRow[];
}) {
  const { t, locale, region } = useI18n();
  const deleteJobWrite = useWriteCall();
  const statusWrite = useWriteCall();
  const deleteFileWrite = useWriteCall();
  const confirm = useConfirm();
  // The reader's language when a manager has approved it, else as written.
  const titleTranslation = translations.find((row) => row.column_name === "title") ?? null;
  const descriptionTranslation =
    translations.find((row) => row.column_name === "description") ?? null;
  const title = localizedFromRow(locale, job.title, titleTranslation) || job.title;
  const description = localizedFromRow(locale, job.description, descriptionTranslation) || null;
  const d = t.maintenance.detail;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [driveWarning, setDriveWarning] = useState<string | null>(null);
  // Which status the row is heading to while the action runs, so the
  // button lights up straight away rather than after the Drive move.
  const [optimisticStatus, setOptimisticStatus] = useState<MaintenanceStatus | null>(null);
  const status = optimisticStatus ?? job.status;

  const [deleting, setDeleting] = useState(false);
  async function removeJob() {
    if (!await confirm({ body: d.deleteConfirm(job.title), confirmLabel: t.common.delete })) return;
    setError(null);
    setDeleting(true);
    startTransition(async () => {
      // Redirects to the board on success; only a refusal comes back.
      const result = await deleteJobWrite((id) => deleteMaintenanceJob(job.id, id));
      setDeleting(false);
      if (!result.ok) setError(result.error);
    });
  }

  function changeStatus(next: MaintenanceStatus) {
    if (next === status) return;
    setError(null);
    setDriveWarning(null);
    setOptimisticStatus(next);
    startTransition(async () => {
      const result = await statusWrite((id) => setMaintenanceStatus(job.id, next, id));
      setOptimisticStatus(null);
      if (!result.ok) setError(result.error);
      else if (result.driveWarning) setDriveWarning(result.driveWarning);
      router.refresh();
    });
  }

  async function removeAttachment(attachmentId: string, fileName: string) {
    if (!await confirm({ body: t.common.removeFileConfirm(fileName), confirmLabel: t.common.remove })) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteFileWrite((id) => deleteMaintenanceAttachment(job.id, attachmentId, id));
      if (!result.ok) setError(result.error);
      router.refresh();
    });
  }

  const due = dueState(job.due_date, status);
  const tone = STATUS_TONE[status];
  const before = job.attachments.filter((a) => a.phase !== "after");
  const after = job.attachments.filter((a) => a.phase === "after");

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href="/maintenance" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground md:min-h-0">
        {t.maintenance.backToBoard}
      </Link>

      <header
        className={`flex flex-col gap-3 rounded-lg border border-l-4 border-border bg-surface p-5 ${DUE_TONE[due].card}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-muted">{job.job_code}</span>
          <span
            className={`rounded-full border px-2 py-0.5 text-xs font-medium ${tone.badge}`}
          >
            {maintenanceStatusLabel(t, status)}
          </span>
          {due !== "none" && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${DUE_TONE[due].badge}`}
            >
              {due === "overdue" ? d.overdue : d.dueSoon}
            </span>
          )}
        </div>
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        {titleTranslation && canManageTranslations && (
          <TranslationPanel
            key={titleTranslation.id + titleTranslation.updated_at}
            row={titleTranslation}
            canManage={canManageTranslations}
          />
        )}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span className="flex items-center gap-1">
            <ENCLOSURE_ICONS.zone aria-hidden="true" className="h-4 w-4" />
            {job.zone_id ? (
              <>
                <ZoneDot colour={job.zone_colour} />
                {placeName(locale, job.zone_name, labelIn(job.zone_labels, "name", locale))}
              </>
            ) : (
              <>
                {t.maintenance.elsewhere}
                {job.place_text ? ` › ${job.place_text}` : ""}
              </>
            )}
          </span>
          {!job.zone_id ? null : job.enclosure_id && canEnclosure ? (
            <Link
              href={`/enclosures/${job.enclosure_id}`}
              className="flex items-center gap-1 hover:text-foreground hover:underline"
            >
              <ENCLOSURE_ICONS.enclosure aria-hidden="true" className="h-4 w-4" />
              {placeName(locale, job.enclosure_name, labelIn(job.enclosure_labels, "name", locale))}
            </Link>
          ) : job.enclosure_id && !job.enclosure_name ? null : (
            <span className="flex items-center gap-1">
              <ENCLOSURE_ICONS.enclosure aria-hidden="true" className="h-4 w-4" />
              {job.enclosure_id
                ? placeName(locale, job.enclosure_name, labelIn(job.enclosure_labels, "name", locale))
                : t.maintenance.zoneWide}
            </span>
          )}
          <span className="flex items-center gap-1">
            <CalendarClock aria-hidden="true" className="h-4 w-4" />
            {job.due_date ? d.due(formatDate(job.due_date, locale)) : d.noDueDate}
          </span>
          {job.assignees.length > 0 ? (
            <span className="flex items-center gap-1">
              <UserRound aria-hidden="true" className="h-4 w-4" />
              {d.assignedTo(
                job.assignees
                  .map((a) => (a.archived ? d.archivedName(a.name) : a.name))
                  .join(", "),
              )}
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <UserRound aria-hidden="true" className="h-4 w-4" />
              {d.unassigned}
            </span>
          )}
        </p>
        <p className="text-xs text-muted">
          {d.logged(formatDate(job.date_created, locale))}
          {job.date_completed && ` · ${d.completed(formatDate(job.date_completed, locale))}`}
        </p>
      </header>

      {canMove ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-muted">{d.status}</h2>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {MAINTENANCE_STATUSES.map((option) => {
              const active = option === status;
              const optionTone = STATUS_TONE[option];
              return (
                <button
                  key={option}
                  type="button"
                  disabled={isPending}
                  aria-pressed={active}
                  onClick={() => changeStatus(option)}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition disabled:opacity-60 sm:py-2 ${
                    active
                      ? `${optionTone.badge} ring-2 ring-primary/40`
                      : "border-border bg-surface text-foreground hover:bg-surface-hover"
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${optionTone.dot}`} />
                  {maintenanceStatusLabel(t, option)}
                </button>
              );
            })}
          </div>
          {driveWarning && (
            <p className="text-xs text-primary">{d.driveWarning(driveWarning)}</p>
          )}
        </section>
      ) : (
        <p className="text-sm text-muted">{canPhotos ? d.readOnlyWithPhotos : d.readOnly}</p>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-6">
          {filesWaiting > 0 && (
            <p role="status" className="text-sm text-muted">{t.common.filesWaitingOnRecord(filesWaiting)}</p>
          )}
          <PhotoSection
            job={job}
            phase="before"
            heading={d.before}
            hint={d.beforeHint}
            empty={d.noBefore}
            addLabel={d.addBefore}
            dropHere={d.dropBefore}
            attachments={before}
            canRemove={canPhotos}
            canAdd={canPhotos}
            canMakeMeme={canMakeMeme}
            disabled={isPending}
            onRemove={removeAttachment}
          />
          <PhotoSection
            job={job}
            phase="after"
            heading={d.after}
            hint={d.afterHint}
            empty={d.noAfter}
            addLabel={d.addAfter}
            dropHere={d.dropAfter}
            attachments={after}
            canRemove={canPhotos}
            canAdd={canPhotos}
            canMakeMeme={canMakeMeme}
            disabled={isPending}
            onRemove={removeAttachment}
          />
          {(canEnterBill || canRecordBill) && (
            <MaintenanceBills
              jobId={job.id}
              bills={bills}
              cost={cost}
              cards={billCards}
              payees={payees}
              canEnterBill={canEnterBill}
              canRecordBill={canRecordBill}
              canCorrectBill={canCorrectBill}
            />
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-muted">
                {t.maintenance.fields.description}
              </h3>
              {canWrite && (
                <ActionLink
                  href={`/maintenance/${job.id}/edit`}
                  label={d.editDetails}
                  icon={ACTION_ICONS.edit}
                  iconOnlyOnMobile={false}
                />
              )}
            </div>
            {description ? (
              <p className="whitespace-pre-line text-sm text-foreground">{description}</p>
            ) : (
              <p className="text-sm text-muted">{d.noDescription}</p>
            )}
            {descriptionTranslation && canManageTranslations && (
              <TranslationPanel
                key={descriptionTranslation.id + descriptionTranslation.updated_at}
                row={descriptionTranslation}
                canManage={canManageTranslations}
              />
            )}
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface p-4 text-sm">
            <div className="flex flex-col">
              <dt className="text-xs text-muted">{d.estimated}</dt>
              <dd className="font-medium text-foreground">
                {job.estimated_cost != null ? formatBaht(job.estimated_cost, locale, region.currencyCode) : d.notSet}
              </dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-xs text-muted">{d.actual}</dt>
              <dd className="font-medium text-foreground">
                {(cost?.actual ?? job.actual_cost) != null
                  ? formatBaht((cost?.actual ?? job.actual_cost) as number, locale, region.currencyCode)
                  : d.notSet}
              </dd>
            </div>
          </dl>

          {canDelete && (
            <div className="flex flex-col gap-1">
              <ActionButton
                icon={ACTION_ICONS.delete}
                variant="danger"
                disabled={isPending}
                onClick={removeJob}
              >
                {isPending && deleting ? d.deleting : d.deleteJob}
              </ActionButton>
              <p className="text-xs text-muted">{d.deleteHint}</p>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}

function PhotoSection({
  job,
  phase,
  heading,
  hint,
  empty,
  addLabel,
  dropHere,
  attachments,
  canRemove,
  canAdd,
  canMakeMeme,
  disabled,
  onRemove,
}: {
  job: MaintenanceJob;
  phase: MaintenancePhase;
  heading: string;
  hint: string;
  empty: string;
  addLabel: string;
  dropHere: string;
  attachments: MaintenanceAttachment[];
  canRemove: boolean;
  canAdd: boolean;
  canMakeMeme: boolean;
  disabled: boolean;
  onRemove: (attachmentId: string, fileName: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold text-foreground">
            {heading} <span className="text-sm text-muted">({attachments.length})</span>
          </h2>
          <span className="text-xs text-muted">{hint}</span>
        </div>
        {canAdd && (
          <ActionButton icon={open ? ACTION_ICONS.clear : ACTION_ICONS.uploadImage} onClick={() => setOpen((v) => !v)}>
            {open ? t.common.close : addLabel}
          </ActionButton>
        )}
      </div>

      {open && (
        <AttachmentUploader
          shrink
          uploadUrl={`/api/maintenance/${job.id}/attachments?phase=${phase}`}
          dropHere={dropHere}
          hint={t.maintenance.form.dropHint}
          onUploaded={() => router.refresh()}
          holds
          onHeld={() => router.refresh()}
        />
      )}

      {attachments.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {attachments.map((attachment) => {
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
                      alt={attachment.file_name ?? t.maintenance.detail.fileFallback}
                      className="aspect-square w-full object-cover"
                    />
                  ) : (
                    <span className="flex aspect-square w-full flex-col items-center justify-center gap-1 p-2 text-center text-xs text-muted">
                      <FileTypeIcon kind={kind} />
                      <span className="line-clamp-2 break-all">
                        {attachment.file_name ?? t.maintenance.detail.fileFallback}
                      </span>
                    </span>
                  )}
                </a>
                {canMakeMeme && kind === "image" && (
                  <div className="p-1">
                    <MakeMemeLink source="maintenance" fileId={attachment.drive_file_id} canMake={canMakeMeme} />
                  </div>
                )}
                {canRemove && (
                  <div className="absolute right-1 top-1 md:hidden md:group-hover:block">
                    <RowActionButton
                      icon={ACTION_ICONS.clear}
                      tone="overlay"
                      label={t.common.remove}
                      subject={attachment.file_name ?? t.maintenance.detail.fileFallback}
                      disabled={disabled}
                      onClick={() =>
                        void onRemove(attachment.id, attachment.file_name ?? t.maintenance.detail.fileFallback)
                      }
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rounded border border-dashed border-border px-4 py-5 text-center text-sm text-muted">
          {empty}
        </p>
      )}
    </section>
  );
}
