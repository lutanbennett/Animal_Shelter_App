"use client";

import { ReturnToField } from "@/components/MoveAfterSave";
import { TagNoteField } from "@/components/TagNoteField";
import { ACTION_ICONS } from "@/components/hub-icons";
import { placeLine } from "@/components/ZoneName";
import { ActionButton } from "@/components/ActionButton";
import { useWriteForm } from "@/lib/use-write-form";
import Link from "@/components/Link";
import { sendToHospital } from "./actions";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate } from "@/lib/format";
import type { CurrentLocation } from "../move/MoveResidentForm";
import { textareaClass } from "@/components/textareaClass";
import { DateInput } from "@/components/DateInput";

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export function SendToHospitalForm({
  residentId,
  current,
  defaultDate,
  defaultNotes,
  today,
  canTagNotes = false,
}: {
  residentId: string;
  current: CurrentLocation;
  /** YYYY-MM-DD; the clinic visit date when reached from a visit record. */
  defaultDate: string;
  defaultNotes: string;
  /** YYYY-MM-DD, server-computed so the max attribute matches the server's check. */
  today: string;
  /** canTagNote(perms, ["placement.hospital"]): the save asks placement.hospital. Default false. */
  canTagNotes?: boolean;
}) {
  const { t, locale } = useI18n();
  const h = t.residents.hospital;
  const [state, onSubmit, pending] = useWriteForm(
    sendToHospital.bind(null, residentId),
    undefined,
  );

  return (
    <form onSubmit={onSubmit} className="flex max-w-2xl flex-col gap-6">
      <ReturnToField />
      <div className="rounded-lg border border-border bg-surface p-4">
        <h2 className="mb-1 text-sm font-medium text-muted">
          {t.residents.move.currentLocation}
        </h2>
        <p className="text-base font-semibold text-foreground">
          {placeLine(current) ||
            t.common.dash}
        </p>
        {current.since && (
          <p className="text-xs text-muted">
            {t.residents.hub.since(formatDate(current.since, locale))}
          </p>
        )}
        <p className="mt-2 text-xs text-muted">{h.returnHint}</p>
      </div>

      <fieldset className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="date" className="text-sm font-medium text-muted">
              {h.fields.date} <span className="text-danger">*</span>
            </label>
            <DateInput
              id="date"
              name="date"
              required
              max={today}
              defaultValue={defaultDate}
              className={inputClass}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="notes" className="text-sm font-medium text-muted">
            {h.fields.notes}
          </label>
          <TagNoteField
            id="notes"
            name="notes"
            rows={3}
            defaultValue={defaultNotes}
            placeholder={h.fields.notesPlaceholder}
            className={textareaClass}
            canTag={canTagNotes}
            initialTags={[]}
            selfId={residentId}
          />
        </div>
      </fieldset>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      <div className="flex items-center gap-3">
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save}
          disabled={pending}>
          {pending ? h.sending : h.sendButton}
        </ActionButton>
        <Link
          href={`/residents/${residentId}`}
          className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover md:min-h-0 md:pointer-coarse:min-h-11"
        >
          {t.common.cancel}
        </Link>
      </div>
    </form>
  );
}
