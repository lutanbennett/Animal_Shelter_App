"use client";

import { TagNoteField } from "@/components/TagNoteField";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useRef, useState } from "react";
import { useWriteForm } from "@/lib/use-write-form";
import Link from "@/components/Link";
import { returnToShelter } from "./actions";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate, todayIso } from "@/lib/format";
import type { EnclosureOption, ZoneOption } from "@/lib/enclosures/options";
import {
  EnclosurePicker,
  capacityWarningLevel,
} from "@/components/EnclosurePicker";
import { CapacityWarningDialog } from "@/components/CapacityWarningDialog";
import { textareaClass } from "@/components/textareaClass";
import { DateInput } from "@/components/DateInput";

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export function ReturnToShelterForm({
  residentId,
  status,
  carerName,
  leftOn,
  previousEnclosure,
  hadPreviousEnclosure,
  zones,
  enclosures,
  today,
  canTagNotes = false,
}: {
  residentId: string;
  /** "Fostered" or "Adopted". */
  status: string;
  carerName: string | null;
  /** Start of the foster / adoption placement, i.e. the date they left. */
  leftOn: string | null;
  /**
   * Where the resident was before leaving, pre-selected in the picker;
   * null when nothing was recorded or that enclosure can't be chosen any
   * more (deleted, or a Lifecycle status rather than a physical enclosure).
   */
  previousEnclosure: EnclosureOption | null;
  /** True when a previous enclosure was recorded, even if it's unavailable now. */
  hadPreviousEnclosure: boolean;
  zones: ZoneOption[];
  enclosures: EnclosureOption[];
  /** YYYY-MM-DD, server-computed so the max attribute matches the server's check. */
  today: string;
  /** canTagNote(perms, ["placement.rehome"]): the save asks placement.rehome. Default false. */
  canTagNotes?: boolean;
}) {
  const { t, locale } = useI18n();
  const r = t.residents.shelterReturn;
  const [state, submit, pending] = useWriteForm(
    returnToShelter.bind(null, residentId),
    undefined,
  );
  const [enclosureId, setEnclosureId] = useState(previousEnclosure?.id ?? "");
  const [warningFor, setWarningFor] = useState<EnclosureOption | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Set once the warning has been accepted so the re-submit goes through.
  const confirmedRef = useRef(false);

  const target = enclosures.find((e) => e.id === enclosureId) ?? null;

  const pickerHint = previousEnclosure
    ? r.defaultHint(previousEnclosure.name)
    : hadPreviousEnclosure
      ? r.previousUnavailable
      : r.noPrevious;

  const leftDate = leftOn ? formatDate(leftOn, locale) : null;
  const currentLine =
    status === "Adopted"
      ? carerName
        ? t.residents.hub.adoptedBy(carerName)
        : t.residents.hub.adoptedNoCarer
      : carerName
        ? t.residents.hub.fosteredWith(carerName)
        : t.residents.hub.fosteredNoCarer;
  const sinceLine = leftDate
    ? carerName
      ? status === "Adopted"
        ? r.adoptedSince(carerName, leftDate)
        : r.fosteredSince(carerName, leftDate)
      : r.awaySince(leftDate)
    : null;

  return (
    <>
      <form
        ref={formRef}
        onSubmit={(e) => {
          if (confirmedRef.current) {
            confirmedRef.current = false;
            submit(e);
            return;
          }
          if (target && capacityWarningLevel(target)) {
            e.preventDefault();
            setWarningFor(target);
          } else {
            submit(e);
          }
        }}
        className="flex max-w-2xl flex-col gap-6"
      >
        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="mb-1 text-sm font-medium text-muted">
            {t.residents.move.currentLocation}
          </h2>
          <p className="text-base font-semibold text-foreground">{currentLine}</p>
          {sinceLine && <p className="text-xs text-muted">{sinceLine}</p>}
        </div>

        <fieldset className="flex flex-col gap-4">
          <legend className="text-base font-semibold text-foreground">
            {r.returnTo}
          </legend>
          <p className="text-sm text-muted">{pickerHint}</p>
          <EnclosurePicker
            zones={zones}
            enclosures={enclosures}
            value={enclosureId}
            onChange={(id) => {
              setEnclosureId(id);
              confirmedRef.current = false;
            }}
            required
            idPrefix="return"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="date" className="text-sm font-medium text-muted">
                {r.fields.date} <span className="text-danger">*</span>
              </label>
              <DateInput
                id="date"
                name="date"
                required
                min={leftOn ? todayIso(new Date(leftOn)) : undefined}
                max={today}
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="notes" className="text-sm font-medium text-muted">
              {r.fields.notes}
            </label>
            <TagNoteField
              id="notes"
              name="notes"
              rows={3}
              placeholder={r.fields.notesPlaceholder}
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
            disabled={pending || !enclosureId}>
            {pending ? r.returning : r.returnButton}
          </ActionButton>
          <Link
            href={`/residents/${residentId}`}
            className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover md:min-h-0 md:pointer-coarse:min-h-11"
          >
            {t.common.cancel}
          </Link>
        </div>
      </form>

      <CapacityWarningDialog
        enclosure={warningFor}
        pending={pending}
        onCancel={() => setWarningFor(null)}
        onConfirm={() => {
          setWarningFor(null);
          confirmedRef.current = true;
          formRef.current?.requestSubmit();
        }}
      />
    </>
  );
}
