"use client";

import { TagNoteField } from "@/components/TagNoteField";
import type { NoteTag } from "@/lib/note-tags/text";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useWriteForm } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate, todayIso } from "@/lib/format";
import { DateInput } from "@/components/DateInput";
import { updateProcedure } from "./actions";

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** Corrects a logged procedure (#pgfx4 t5): the same fields the log form has, less its files (kept on the tab's row). */
export function ProcedureEditForm({
  residentId,
  procedure,
  procedureTypes,
  clinicVisits,
  noteTags,
  canTagNotes = false,
}: {
  residentId: string;
  procedure: { id: string; date: string; procedure_type_id: string; clinic_visit_id: string | null; notes: string | null };
  procedureTypes: { id: string; name: string }[];
  clinicVisits: { id: string; appointment_date: string; reason: string | null }[];
  noteTags: readonly NoteTag[];
  canTagNotes?: boolean;
}) {
  const { t, locale } = useI18n();
  const [state, onSubmit, pending] = useWriteForm(updateProcedure, undefined);
  return (
    <form onSubmit={onSubmit} className="flex max-w-2xl flex-col gap-6">
      <input type="hidden" name="residentId" value={residentId} />
      <input type="hidden" name="procedureId" value={procedure.id} />
      <div className="flex flex-col gap-1">
        <label htmlFor="procedureTypeId" className="text-sm font-medium text-muted">
          {t.procedures.type} <span className="text-danger">*</span>
        </label>
        <select id="procedureTypeId" name="procedureTypeId" required defaultValue={procedure.procedure_type_id} className={inputClass}>
          {procedureTypes.map((type) => (
            <option key={type.id} value={type.id}>{type.name}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="date" className="text-sm font-medium text-muted">{t.procedures.date}</label>
          <DateInput id="date" name="date" required defaultValue={procedure.date} max={todayIso()} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="clinicVisitId" className="text-sm font-medium text-muted">{t.procedures.linkedVisit}</label>
          <select id="clinicVisitId" name="clinicVisitId" defaultValue={procedure.clinic_visit_id ?? ""} className={inputClass}>
            <option value="">{t.procedures.noLinkedVisit}</option>
            {clinicVisits.map((a) => (
              <option key={a.id} value={a.id}>
                {formatDate(a.appointment_date, locale)}
                {a.reason ? ` — ${a.reason}` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-muted">{t.procedures.notes}</label>
        <TagNoteField
          id="notes"
          name="notes"
          rows={4}
          defaultValue={procedure.notes ?? ""}
          placeholder={t.procedures.notesPlaceholder}
          className={inputClass}
          canTag={canTagNotes}
          initialTags={noteTags}
          selfId={residentId}
        />
      </div>
      {state && !state.ok && <p className="text-sm text-danger">{state.error}</p>}
      <div>
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save} disabled={pending}>
          {pending ? t.procedures.saving : t.procedures.saveChanges}
        </ActionButton>
      </div>
    </form>
  );
}
