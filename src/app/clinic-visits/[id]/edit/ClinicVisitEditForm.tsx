"use client";

import { TagNoteField } from "@/components/TagNoteField";
import type { NoteTag } from "@/lib/note-tags/text";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import Link from "next/link";
import { useState } from "react";
import { useWriteForm } from "@/lib/use-write-form";
import { updateClinicVisit } from "./actions";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { ClinicOption } from "@/app/clinic-visits/new/ClinicVisitForm";
import type { DoctorNamesByClinic } from "@/lib/clinics/doctors";
import { DoctorNameField } from "../../DoctorNameField";
import { DateTimeInput } from "@/components/DateInput";

export type ClinicVisitInitial = {
  id: string;
  resident_id: string;
  clinic_id: string | null;
  on_site: boolean;
  appointment_date: string;
  status: string;
  reason: string | null;
  doctor_name: string | null;
  notes: string | null;
  cost: number | null;
};

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** An ISO timestamp as the local `datetime-local` value (minutes precision). */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Edits one visit after it's booked — the booking form is for several
 * residents at once and has no cancelled state, so this is its own
 * single-row form: mark the visit completed or cancelled, fix the date or
 * clinic, and record what it cost from the invoice.
 */
export function ClinicVisitEditForm({
  visit,
  clinics,
  doctorNamesByClinic,
  canAddDoctor = false,
  residentDisplayName,
  cancelHref,
  canTagNotes = false,
  noteTags = [],
  costNotesOnly = false,
}: {
  visit: ClinicVisitInitial;
  /** canTagNote(perms, ["medical.visits"]): the save asks medical.visits. Default false. */
  canTagNotes?: boolean;
  noteTags?: NoteTag[];
  clinics: ClinicOption[];
  doctorNamesByClinic: DoctorNamesByClinic;
  /** `clinics.doctors`: the free-text doctor name is offered only with it (a new name adds a doctor). */
  canAddDoctor?: boolean;
  residentDisplayName: string;
  cancelHref: string;
  /** A deceased resident: only cost and notes are drawn, because 0310 lets only those change. */
  costNotesOnly?: boolean;
}) {
  const [state, onSubmit, pending] = useWriteForm(updateClinicVisit, undefined);
  const { t } = useI18n();
  const v = t.vetVisits;
  const [clinicId, setClinicId] = useState(visit.clinic_id ?? "");

  return (
    <form onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-6">
      <input type="hidden" name="visitId" value={visit.id} />
      <input type="hidden" name="residentId" value={visit.resident_id} />
      {costNotesOnly && <input type="hidden" name="costNotesOnly" value="1" />}

      <p className="text-sm text-muted">{v.forResident(residentDisplayName)}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        {!costNotesOnly && (
          <>
        <div className="flex flex-col gap-1">
          <label htmlFor="clinicId" className="text-sm font-medium text-muted">
            {v.vetClinic}
          </label>
          <select
            id="clinicId"
            name="clinicId"
            value={clinicId}
            onChange={(e) => setClinicId(e.target.value)}
            className={inputClass}
          >
            <option value="">{v.noClinic}</option>
            {clinics.map((clinic) => (
              <option key={clinic.id} value={clinic.id}>
                {clinic.name}
              </option>
            ))}
          </select>
        </div>

<div className="flex flex-col gap-1">
          <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground md:min-h-0">
            <input type="checkbox" name="onSite" value="1" defaultChecked={visit.on_site} className="h-5 w-5 accent-primary" />
            {v.onSite}
          </label>
          <p className="text-xs text-muted">{v.onSiteHint}</p>
        </div>

        <DoctorNameField
          clinicId={clinicId}
          namesByClinic={doctorNamesByClinic}
          canAddDoctor={canAddDoctor}
          defaultClinicId={visit.clinic_id ?? ""}
          defaultValue={visit.doctor_name ?? ""}
          className={inputClass}
        />

        <div className="flex flex-col gap-1">
          <label htmlFor="appointmentDate" className="text-sm font-medium text-muted">
            {v.dateTime}
          </label>
          <DateTimeInput
            id="appointmentDate"
            name="appointmentDate"
            required
            defaultValue={toLocalInput(visit.appointment_date)}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="reason" className="text-sm font-medium text-muted">
            {v.reason}
          </label>
          <input
            id="reason"
            name="reason"
            type="text"
            defaultValue={visit.reason ?? ""}
            placeholder={v.reasonPlaceholder}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-sm font-medium text-muted">
            {v.status}
          </label>
          <select id="status" name="status" defaultValue={visit.status} className={inputClass}>
            <option value="scheduled">{v.statusScheduled}</option>
            <option value="completed">{v.statusCompleted}</option>
            <option value="cancelled">{v.statusCancelled}</option>
          </select>
          <p className="text-xs text-muted">{v.statusHint}</p>
        </div>

          </>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="cost" className="text-sm font-medium text-muted">
            {v.cost}
          </label>
          <input
            id="cost"
            name="cost"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            defaultValue={visit.cost ?? ""}
            placeholder="฿"
            className={inputClass}
          />
          <p className="text-xs text-muted">{v.costHint}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-muted">
          {v.notes}
        </label>
        <TagNoteField
          id="notes"
          name="notes"
          rows={3}
          defaultValue={visit.notes ?? ""}
          placeholder={v.notesPlaceholder}
          className={inputClass}
          canTag={canTagNotes}
          initialTags={noteTags}
          selfId={visit.resident_id}
        />
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      <div className="flex items-center gap-4">
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save}
          disabled={pending}>
          {pending ? t.common.saving : t.common.saveChanges}
        </ActionButton>
        <Link href={cancelHref} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground md:min-h-0">
          {t.common.cancel}
        </Link>
      </div>
    </form>
  );
}
