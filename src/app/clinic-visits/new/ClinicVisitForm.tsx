"use client";

import { TagNoteField } from "@/components/TagNoteField";
import type { NoteTag } from "@/lib/note-tags/text";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useState } from "react";
import { useWriteForm } from "@/lib/use-write-form";
import { bookClinicVisit } from "./actions";
import { ResidentPicker, type ResidentOption } from "@/components/ResidentPicker";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { DoctorNamesByClinic } from "@/lib/clinics/doctors";
import { DoctorNameField } from "../DoctorNameField";
import { DateTimeInput } from "@/components/DateInput";

export type { ResidentOption };

export type ClinicOption = {
  id: string;
  name: string;
};

export function ClinicVisitForm({
  residents,
  clinics,
  doctorNamesByClinic,
  canAddDoctor = false,
  preselectedResidentIds,
  preselectedClinicId,
  returnTo,
  canTagNotes = false,
}: {
  residents: ResidentOption[];
  clinics: ClinicOption[];
  doctorNamesByClinic: DoctorNamesByClinic;
  /** `clinics.doctors`: the free-text doctor name is offered only with it (a new name adds a doctor). */
  canAddDoctor?: boolean;
  preselectedResidentIds: string[];
  /** From a clinic's page; ignored unless it is one of `clinics` (a doctor's own). */
  preselectedClinicId: string;
  /** A page from the known list (booking-return.ts) to go back to after saving; "" for the usual place. */
  returnTo: string;
  /** canTagNote(perms, ["medical.visits"]): a tag is a link row in the visit's notes, saved under medical.visits. Default false. */
  canTagNotes?: boolean;
}) {
  const [state, onSubmit, pending] = useWriteForm(bookClinicVisit, undefined);
  const { t } = useI18n();
  const [selectedIds, setSelectedIds] = useState<string[]>(
    preselectedResidentIds,
  );
  const [clinicId, setClinicId] = useState(preselectedClinicId);
  const [status, setStatus] = useState<"scheduled" | "completed">("scheduled");
  // The status is never changed for the user: a past date left on Scheduled
  // stays Scheduled and shows as overdue, as the status hint says.
  const [datePassed, setDatePassed] = useState(false);

  function handleDateChange(value: string) {
    setDatePassed(!!value && new Date(value).getTime() <= Date.now());
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-6">
      {returnTo && <input type="hidden" name="from" value={returnTo} />}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-muted">
          {t.vetVisits.residentsLabel}
        </label>
        <ResidentPicker
          residents={residents}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
          triggerLabel={t.vetVisits.selectResidents}
        />
        {selectedIds.map((id) => (
          <input key={id} type="hidden" name="residentIds" value={id} />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="clinicId" className="text-sm font-medium text-muted">
            {t.vetVisits.vetClinic}
          </label>
          <select
            id="clinicId"
            name="clinicId"
            value={clinicId}
            onChange={(e) => setClinicId(e.target.value)}
            className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
          >
            <option value="">{t.vetVisits.noClinic}</option>
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

<div className="flex flex-col gap-1">
          <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground md:min-h-0">
            <input type="checkbox" name="onSite" value="1" defaultChecked={false} className="h-5 w-5 accent-primary" />
            {t.vetVisits.onSite}
          </label>
          <p className="text-xs text-muted">{t.vetVisits.onSiteHint}</p>
        </div>

        <DoctorNameField
          clinicId={clinicId}
          namesByClinic={doctorNamesByClinic}
          canAddDoctor={canAddDoctor}
          className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
        />

        <div className="flex flex-col gap-1">
          <label
            htmlFor="appointmentDate"
            className="text-sm font-medium text-muted"
          >
            {t.vetVisits.dateTime}
          </label>
          <DateTimeInput
            id="appointmentDate"
            oneLine
            name="appointmentDate"
            required
            onChange={(e) => handleDateChange(e.target.value)}
            className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
          />
          <p className="text-xs text-muted">{t.vetVisits.dateTimeHint}</p>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="reason" className="text-sm font-medium text-muted">
            {t.vetVisits.reason}
          </label>
          <input
            id="reason"
            name="reason"
            type="text"
            placeholder={t.vetVisits.reasonPlaceholder}
            className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-sm font-medium text-muted">
            {t.vetVisits.status}
          </label>
          <select
            id="status"
            name="status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "scheduled" | "completed");
            }}
            className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
          >
            <option value="scheduled">{t.vetVisits.statusScheduled}</option>
            <option value="completed">{t.vetVisits.statusCompleted}</option>
          </select>
          <p className="text-xs text-muted">{t.vetVisits.statusHint}</p>
          {datePassed && status === "scheduled" && (
            <p role="status" className="text-xs font-medium text-foreground">{t.vetVisits.pastScheduledWarning}</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-muted">
          {t.vetVisits.notes}
        </label>
        <TagNoteField
          id="notes"
          name="notes"
          rows={3}
          placeholder={t.vetVisits.notesPlaceholder}
          className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
          canTag={canTagNotes}
          initialTags={[]}
          selfId={undefined}
        />
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      <div>
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save}
          disabled={pending}>
          {pending ? t.vetVisits.booking : t.vetVisits.bookButton(selectedIds.length)}
        </ActionButton>
      </div>
    </form>
  );
}
