"use client";

import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useState, useTransition, type FormEvent } from "react";
import Link from "@/components/Link";
import { createBloodTest } from "./actions";
import { CbcValueFields } from "./CbcValueFields";
import { ReportCheckFields } from "./ReportCheckFields";
import type { ChosenAnimal } from "@/lib/blood-values/report-match";
import type { Panel } from "@/lib/medical/cbc";
import { WRITE_REQUEST_FIELD } from "@/lib/write-requests";
import { useWriteCall } from "@/lib/use-write-form";
import {
  FileDropZone,
  PendingFileList,
  UploadProgressPanel,
  useDeferredUploads,
  type PendingFile,
} from "@/components/DeferredUploads";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate, todayIso } from "@/lib/format";
import { visitDate } from "@/lib/clinics/linkable";
import { DateInput } from "@/components/DateInput";

export type BloodTestTypeOption = { id: string; name: string; isCbc: boolean; panel: Panel | null };
export type ClinicVisitOption = {
  id: string;
  appointment_date: string;
  reason: string | null;
};

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * The routine panel, preselected so the common case is one tap. Matched by
 * name prefix so an admin renaming the seeded row (0050) to plain "CBC"
 * keeps the default; falls back to the first type if none matches.
 */
function defaultTypeId(types: BloodTestTypeOption[]): string {
  return (
    types.find((type) => type.isCbc)?.id ??
    types[0]?.id ??
    ""
  );
}

/**
 * One form for the test's details and its files. The lab scan is picked
 * here and uploaded on Save (useDeferredUploads), after which the page
 * goes to the Blood Tests tab; a report that turns up later is attached
 * from the tab's row instead.
 */
export function BloodTestForm({
  residentId,
  residentDisplayName,
  animal,
  bloodTestTypes,
  clinicVisits,
  preselectedClinicVisitId,
  stagedUpload = null,
}: {
  residentId: string;
  residentDisplayName: string;
  /** What the report's name, species and sex are compared with. */
  animal: ChosenAnimal;
  bloodTestTypes: BloodTestTypeOption[];
  clinicVisits: ClinicVisitOption[];
  preselectedClinicVisitId: string | null;
  /** A report already stored by the upload centre: filed on this test by reference when it saves (/api/uploads/[id]/attach). */
  stagedUpload?: { id: string; fileName: string } | null;
}) {
  const { t, locale } = useI18n();
  const move = useMoveAfterSave();
  const [pending, startTransition] = useTransition();
  const [typeId, setTypeId] = useState(() => defaultTypeId(bloodTestTypes));
  const panel = bloodTestTypes.find((type) => type.id === typeId)?.panel ?? null;
  const [valuesFailed, setValuesFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = useWriteCall();
  const [stagedFailed, setStagedFailed] = useState(false);
  const [saved, setSaved] = useState<{ bloodTestId: string; date: string } | null>(null);
  const [dateTouched, setDateTouched] = useState(false);
  const [date, setDate] = useState(() => {
    if (preselectedClinicVisitId) {
      const match = clinicVisits.find((a) => a.id === preselectedClinicVisitId);
      if (match) return visitDate(match);
    }
    return "";
  });
  const uploads = useDeferredUploads();
  const tabHref = `/residents/${residentId}/blood-tests`;

  function handleClinicVisitChange(id: string) {
    if (dateTouched || !id) return;
    const match = clinicVisits.find((a) => a.id === id);
    if (match) setDate(visitDate(match));
  }

  async function uploadPending(bloodTestId: string, items?: PendingFile[], stay = valuesFailed || stagedFailed) {
    const { failed, held } = await uploads.upload(
      `/api/blood-tests/${bloodTestId}/attachments`,
      items,
    );
    if (!failed && held + uploads.heldCount === 0 && !stay) move.push(tabHref);
  }

  /** Files the staged report on the saved test. False, with the reason on screen, when it could not. */
  async function fileStaged(bloodTestId: string) {
    setError(null);
    let reason = "";
    try {
      const res = await fetch(`/api/uploads/${stagedUpload!.id}/attach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId: bloodTestId }),
      });
      if (res.ok) {
        setStagedFailed(false);
        return true;
      }
      reason = ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "";
    } catch {
      // No answer at all: the same message, with no reason to add.
    }
    setStagedFailed(true);
    setError(`${t.uploadCentre.stagedNotFiledBlood} ${reason}`.trim());
    return false;
  }

  function retryStaged(bloodTestId: string) {
    startTransition(async () => {
      const clear = uploads.failures.length === 0 && uploads.heldCount === 0;
      if ((await fileStaged(bloodTestId)) && !valuesFailed && clear) move.push(tabHref);
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await save((requestId) => {
        formData.set(WRITE_REQUEST_FIELD, requestId);
        return createBloodTest(undefined, formData);
      });
      if (!result.ok) {
        setError(result.error ?? t.bloodTests.errors.saveFailed);
        return;
      }
      setSaved({ bloodTestId: result.bloodTestId, date: result.date });
      if (result.valuesFailed) setValuesFailed(true);
      // The test exists from here on: a failed report is retried on it (#updct t8), and the picked files still upload.
      const filed = stagedUpload ? await fileStaged(result.bloodTestId) : true;
      if (uploads.queued.length === 0) {
        if (result.valuesFailed || !filed) return;
        move.push(tabHref);
        return;
      }
      await uploadPending(result.bloodTestId, undefined, !filed || (result.valuesFailed ?? false));
    });
  }

  // Never a second Save: once the test exists the form is not offered again.
  if (saved) {
    const progress = uploads.files.length > 0;
    return (
      <div className="flex max-w-2xl flex-col gap-3">
        {valuesFailed && <p role="alert" className="text-sm font-medium text-danger">{t.bloodTests.cbc.valuesNotSaved}</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {stagedFailed && (
          <div>
            <ActionButton type="button" variant="primary" icon={ACTION_ICONS.refresh} disabled={pending} onClick={() => retryStaged(saved.bloodTestId)}>
              {t.common.retry}
            </ActionButton>
          </div>
        )}
        {progress && (
          <UploadProgressPanel
            saved={t.bloodTests.savedHeading(residentDisplayName, formatDate(saved.date, locale))}
            uploads={uploads}
            onRetry={(item) => void uploadPending(saved.bloodTestId, [item])}
            continueHref={tabHref}
            continueLabel={t.bloodTests.done}
          />
        )}
        {(valuesFailed || stagedFailed || !progress) && (
          <Link href={tabHref} className="text-sm font-medium text-primary hover:underline">{t.bloodTests.done}</Link>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-2xl flex-col gap-6">
      <input type="hidden" name="residentId" value={residentId} />

      <p className="text-sm text-muted">{t.bloodTests.forResident(residentDisplayName)}</p>

      <div className="flex flex-col gap-1">
        <label htmlFor="bloodTestTypeId" className="text-sm font-medium text-muted">
          {t.bloodTests.testType} <span className="text-danger">*</span>
        </label>
        <select
          id="bloodTestTypeId"
          name="bloodTestTypeId"
          required
          value={typeId}
          onChange={(e) => setTypeId(e.target.value)}
          className={inputClass}
        >
          {bloodTestTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="date" className="text-sm font-medium text-muted">
            {t.bloodTests.dateOfTest}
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
            {t.bloodTests.linkedVisit}
          </label>
          <select
            id="clinicVisitId"
            name="clinicVisitId"
            defaultValue={preselectedClinicVisitId ?? ""}
            onChange={(e) => handleClinicVisitChange(e.target.value)}
            className={inputClass}
          >
            <option value="">{t.bloodTests.noLinkedVisit}</option>
            {clinicVisits.map((a) => (
              <option key={a.id} value={a.id}>
                {formatDate(a.appointment_date, locale)}
                {a.reason ? ` — ${a.reason}` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ReportCheckFields animal={animal} />

      {panel && <CbcValueFields key={panel} panel={panel} />}

      <div className="flex flex-col gap-1">
        <label htmlFor="results" className="text-sm font-medium text-muted">
          {t.bloodTests.results}
        </label>
        <textarea
          id="results"
          name="results"
          rows={4}
          placeholder={t.bloodTests.resultsPlaceholder}
          className={inputClass}
        />
        <p className="text-xs text-muted">{t.bloodTests.resultsHint}</p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-muted">{t.bloodTests.files}</span>
        {stagedUpload && <p className="text-sm font-medium">{t.uploadCentre.attachedFile(stagedUpload.fileName)}</p>}
        <p className="text-xs text-muted">{t.bloodTests.attachHint}</p>
        <FileDropZone holds
          label={t.bloodTests.uploader.dropHere}
          hint={t.bloodTests.uploader.hint}
          onFiles={uploads.addFiles}
        />
        <PendingFileList files={uploads.files} onRemove={uploads.removeFile} onRetry={null} />
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}

      <div>
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save}
          disabled={pending}>
          {pending ? t.bloodTests.saving : t.bloodTests.saveButton}
        </ActionButton>
      </div>
    </form>
  );
}
