"use client";

import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { TagNoteField } from "@/components/TagNoteField";
import type { NoteTag } from "@/lib/note-tags/text";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { RowActionButton } from "@/components/RowAction";
import { useState, useTransition, type FormEvent } from "react";
import { createProcedure } from "./actions";
import {
  FileDropZone,
  PendingFileList,
  UploadProgressPanel,
  useDeferredUploads,
  type PendingFile,
} from "@/components/DeferredUploads";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { WRITE_REQUEST_FIELD } from "@/lib/write-requests";
import { formatDate, todayIso } from "@/lib/format";
import { visitDate } from "@/lib/clinics/linkable";
import { MicrochipForm } from "@/components/MicrochipForm";
import { DateInput } from "@/components/DateInput";

/** The 0031 seed type is "Microchipping"; a shelter-added "Microchip implant" counts too. */
const isMicrochipping = (typeName: string) => /microchip/i.test(typeName);

export type ProcedureTypeOption = { id: string; name: string };
export type ClinicVisitOption = {
  id: string;
  appointment_date: string;
  reason: string | null;
};

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * One form for the procedure's details and its files. X-rays and scans
 * are picked here and uploaded on Save (useDeferredUploads), after which
 * the page goes to the Procedures tab; files that arrive later are
 * attached from the tab's row instead.
 */
export function ProcedureForm({
  residentId,
  residentDisplayName,
  microchip,
  procedureTypes,
  clinicVisits,
  preselectedClinicVisitId,
  canTagNotes = false,
}: {
  residentId: string;
  residentDisplayName: string;
  /** canTagNote(perms, ["medical.procedures"]): the save asks medical.procedures. Default false. */
  canTagNotes?: boolean;
  /**
   * The current chip, when the person may set it (admin, staff, doctor). After a
   * Microchipping is saved they are asked for the number before leaving.
   */
  microchip: { number: string | null; implantedOn: string | null } | null;
  procedureTypes: ProcedureTypeOption[];
  clinicVisits: ClinicVisitOption[];
  preselectedClinicVisitId: string | null;
}) {
  const { t, locale } = useI18n();
  const move = useMoveAfterSave();
  const [pending, startTransition] = useTransition();
  // The one write on this form (procedures.create).
  const save = useWriteCall();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{
    procedureId: string;
    typeName: string;
    date: string;
  } | null>(null);

  // The type switches between "pick one" and "add a new one" the way the
  // prescription form's medication field does; whichever input is mounted
  // is what gets submitted.
  const [isAddingType, setIsAddingType] = useState(procedureTypes.length === 0);

  // Linking a clinic visit defaults the date to the visit's date until the
  // user has typed a date themselves — same behaviour as weight and blood
  // tests.
  const [dateTouched, setDateTouched] = useState(false);
  const [date, setDate] = useState(() => {
    if (preselectedClinicVisitId) {
      const match = clinicVisits.find((a) => a.id === preselectedClinicVisitId);
      if (match) return visitDate(match);
    }
    return "";
  });
  const uploads = useDeferredUploads();
  const tabHref = `/residents/${residentId}/procedures`;
  const [askForChip, setAskForChip] = useState(false);

  // Where a save ends: the Procedures tab, or first the chip prompt when a
  // Microchipping was just logged by someone who may record the number.
  function finish(typeName: string) {
    if (microchip && isMicrochipping(typeName)) setAskForChip(true);
    else move.push(tabHref);
  }

  function handleClinicVisitChange(id: string) {
    if (dateTouched || !id) return;
    const match = clinicVisits.find((a) => a.id === id);
    if (match) setDate(visitDate(match));
  }

  async function uploadPending(procedureId: string, typeName: string, items?: PendingFile[]) {
    const { failed, held } = await uploads.upload(
      `/api/procedures/${procedureId}/attachments`,
      items,
    );
    // Held files stay on the panel so the person reads that they are kept (#hldrs t2); the chip question still comes first.
    if (!failed && (held + uploads.heldCount === 0 || (microchip && isMicrochipping(typeName)))) finish(typeName);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      // set(), not append(): a retry of the same attempt must never send two ids.
      const result = await save((requestId) => {
        formData.set(WRITE_REQUEST_FIELD, requestId);
        return createProcedure(undefined, formData);
      });
      if (!result || !result.ok) {
        setError(result?.error ?? t.procedures.errors.saveFailed);
        return;
      }
      setSaved({
        procedureId: result.procedureId,
        typeName: result.typeName,
        date: result.date,
      });
      if (uploads.queued.length === 0) {
        finish(result.typeName);
        return;
      }
      await uploadPending(result.procedureId, result.typeName);
    });
  }

  if (saved && askForChip && microchip) {
    const c = t.residents.hub.chipForm;
    return (
      <section className="flex max-w-2xl flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <p className="text-sm text-success">
          {t.procedures.savedHeading(saved.typeName, residentDisplayName, formatDate(saved.date, locale))}
        </p>
        <div>
          <h2 className="text-lg font-semibold text-foreground">{c.promptHeading}</h2>
          <p className="text-sm text-muted">{c.promptBody(residentDisplayName)}</p>
        </div>
        <MicrochipForm
          residentId={residentId}
          number={microchip.number}
          // The chip went in on the day of the procedure, unless one was
          // already on file with its own date.
          implantedOn={microchip.number ? microchip.implantedOn : saved.date}
          onDone={() => move.push(tabHref)}
          cancelLabel={c.promptSkip}
        />
      </section>
    );
  }

  if (saved && uploads.files.length > 0) {
    return (
      <UploadProgressPanel
        saved={t.procedures.savedHeading(
          saved.typeName,
          residentDisplayName,
          formatDate(saved.date, locale),
        )}
        uploads={uploads}
        onRetry={(item) => void uploadPending(saved.procedureId, saved.typeName, [item])}
        continueHref={tabHref}
        continueLabel={t.procedures.done}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-2xl flex-col gap-6">
      <input type="hidden" name="residentId" value={residentId} />

      <p className="text-sm text-muted">{t.procedures.forResident(residentDisplayName)}</p>

      <div className="flex flex-col gap-1">
        <label htmlFor="procedureTypeId" className="text-sm font-medium text-muted">
          {t.procedures.type} <span className="text-danger">*</span>
        </label>
        {isAddingType ? (
          <div className="flex gap-2">
            <input
              id="newProcedureTypeName"
              name="newProcedureTypeName"
              required
              autoFocus={procedureTypes.length > 0}
              placeholder={t.procedures.newTypePlaceholder}
              className={`${inputClass} flex-1`}
            />
            {procedureTypes.length > 0 && (
              <RowActionButton
                icon={ACTION_ICONS.clear}
                label={t.procedures.chooseExistingType}
                onClick={() => setIsAddingType(false)}
              />
            )}
          </div>
        ) : (
          <select
            id="procedureTypeId"
            name="procedureTypeId"
            required
            defaultValue=""
            autoFocus
            onChange={(e) => {
              if (e.target.value === "__new__") setIsAddingType(true);
            }}
            className={inputClass}
          >
            <option value="" disabled>
              {t.procedures.selectType}
            </option>
            {procedureTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
            <option value="__new__">{t.procedures.addNewType}</option>
          </select>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="date" className="text-sm font-medium text-muted">
            {t.procedures.date}
          </label>
          <DateInput
            id="date"
            name="date"
            required
            value={date}
            max={todayIso()}
            onChange={(e) => {
              setDateTouched(true);
              setDate(e.target.value);
            }}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="clinicVisitId" className="text-sm font-medium text-muted">
            {t.procedures.linkedVisit}
          </label>
          <select
            id="clinicVisitId"
            name="clinicVisitId"
            defaultValue={preselectedClinicVisitId ?? ""}
            onChange={(e) => handleClinicVisitChange(e.target.value)}
            className={inputClass}
          >
            <option value="">{t.procedures.noLinkedVisit}</option>
            {clinicVisits.map((a) => (
              <option key={a.id} value={a.id}>
                {formatDate(a.appointment_date, locale)}
                {a.reason ? ` — ${a.reason}` : ""}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted">{t.procedures.linkedVisitHint}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-muted">
          {t.procedures.notes}
        </label>
        <TagNoteField
          id="notes"
          name="notes"
          rows={4}
          placeholder={t.procedures.notesPlaceholder}
          className={inputClass}
          canTag={canTagNotes}
          initialTags={[]}
          selfId={residentId}
        />
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-muted">{t.procedures.files}</span>
        <p className="text-xs text-muted">{t.procedures.attachHint}</p>
        <FileDropZone holds
          label={t.procedures.uploader.dropHere}
          hint={t.procedures.uploader.hint}
          onFiles={uploads.addFiles}
        />
        <PendingFileList files={uploads.files} onRemove={uploads.removeFile} onRetry={null} />
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}

      <div>
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save}
          disabled={pending}>
          {pending ? t.procedures.saving : t.procedures.saveButton}
        </ActionButton>
      </div>
    </form>
  );
}
