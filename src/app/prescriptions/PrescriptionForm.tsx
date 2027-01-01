"use client";

import { ReturnToField } from "@/components/MoveAfterSave";
import { TagNoteField } from "@/components/TagNoteField";
import type { NoteTag } from "@/lib/note-tags/text";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { RowActionButton } from "@/components/RowAction";
import Link from "@/components/Link";
import { useState } from "react";
import { useWriteForm } from "@/lib/use-write-form";
import { createPrescription, updatePrescription } from "./actions";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate, todayIso } from "@/lib/format";
import { doseUnitLabel } from "@/lib/i18n/enum-labels";
import { UnitSelect } from "@/components/UnitSelect";
import { defaultRoundKeys, showsRoundTicks, tickVerdict } from "@/lib/prescriptions/rounds";
import {
  parseScheduleForm,
  scheduleToForm,
  AS_NEEDED,
  type RxSchedule,
} from "@/lib/prescriptions/schedule";
import { ScheduleDays } from "./ScheduleDays";
import type { MedicationOption, ClinicVisitOption, RoundOption } from "@/lib/prescriptions/options";
import { OptionalDateInput } from "@/components/OptionalDateInput";
import { visitDate } from "@/lib/clinics/linkable";
import { DateInput } from "@/components/DateInput";
import { overlappingCourses, type Course } from "@/lib/prescriptions/courses";
import { proposeDose, STRENGTH_UNITS, type StrengthUnit } from "@/lib/prescriptions/dose";
import { StrengthFields } from "@/components/StrengthFields";

export type { MedicationOption, ClinicVisitOption };

/** The columns the edit page loads to prefill the form. */
export type PrescriptionInitial = {
  id: string;
  medication_id: string | null;
  clinic_visit_id: string | null;
  dose_quantity: number | null;
  start_date: string;
  end_date: string | null;
  notes: string | null;
  /** Which days (0283): every N days / weeks / months, or none = as needed. */
  schedule_unit: RxSchedule["schedule_unit"];
  schedule_every: number | null;
  schedule_weekdays: number[] | null;
  schedule_month_days: number[] | null;
  /** The rounds ticked now (prescription_rounds), as round ids. */
  round_ids?: string[];
  /** The amount given in each ticked round (prescription_rounds.dose_quantity), by round id. */
  round_doses?: Record<string, number | null>;
  owner_supplied?: boolean | null;
};

/** The latest weight on file, however old. `hidden` = this login cannot read weights. */
export type LatestWeight = { kg: number; date: string } | "hidden" | null;

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * One form for adding and editing. Edit mode prefills every field from
 * `initial` and submits `updatePrescription` instead; the inline "add a new
 * medication" affordance stays available either way.
 */
/**
 * The name, with the unit it is dosed in after it — unless the name already
 * says so ("Amoxicillin 250mg tablet" does not need "(tablet(s))" after it).
 */
function medicationOptionLabel(t: Parameters<typeof doseUnitLabel>[0], m: { name: string; dose_unit: string }) {
  return m.name.toLowerCase().includes(m.dose_unit.toLowerCase())
    ? m.name
    : `${m.name} (${doseUnitLabel(t, m.dose_unit)})`;
}

export function PrescriptionForm({
  mode = "create",
  residentId,
  residentDisplayName,
  medications,
  clinicVisits,
  rounds,
  preselectedClinicVisitId = null,
  initial = null,
  cancelHref,
  canTagNotes = false,
  noteTags = [],
  canAddMedication = false,
  latestWeight = null,
  courses = [],
  source = null,
}: {
  mode?: "create" | "edit";
  residentId: string;
  residentDisplayName: string;
  medications: MedicationOption[];
  clinicVisits: ClinicVisitOption[];
  rounds: RoundOption[];
  preselectedClinicVisitId?: string | null;
  initial?: PrescriptionInitial | null;
  cancelHref: string;
  /** canTagNote(perms, ["medical.prescriptions"]): the save asks medical.prescriptions. Default false. */
  canTagNotes?: boolean;
  noteTags?: NoteTag[];
  /** can(perms, "stock.medications"): the medication insert asks it (0291). */
  canAddMedication?: boolean;
  latestWeight?: LatestWeight;
  /** This resident's prescriptions, for the running-course check (create only). */
  courses?: Course[];
  /** The visit report this is being taken from (create only). */
  source?: { id: string; href: string; name: string } | null;
}) {
  const [state, onSubmit, pending] = useWriteForm(
    mode === "create" ? createPrescription : updatePrescription,
    undefined,
  );
  const { t, locale } = useI18n();
  // A visit passed in the URL that the list does not offer (one after today)
  // is not preselected: the form starts unlinked rather than on a hidden value.
  const preselectedVisit =
    clinicVisits.find((a) => a.id === preselectedClinicVisitId) ?? null;

  // Medication switches between "pick one" and "add a new
  // one" the way the intake form's origin field does; whichever set of
  // inputs is mounted is what gets submitted.
  const [medicationId, setMedicationId] = useState(initial?.medication_id ?? "");
  const [isAddingMedication, setIsAddingMedication] = useState(
    canAddMedication && medications.length === 0,
  );
  const [dose, setDose] = useState(initial?.dose_quantity == null ? "" : String(initial.dose_quantity));
  const [perKg, setPerKg] = useState("");
  const [perKgUnit, setPerKgUnit] = useState<StrengthUnit>("mg");
  const [newMedicationUnit, setNewMedicationUnit] = useState<string>("tablet");
  // Which days (0283); the ticks below are the times on those days, one dose each.
  const [ticked, setTicked] = useState<Set<string>>(
    () =>
      new Set(
        initial?.round_ids ??
          // A new prescription is every day, so it starts with the Morning dose ticked.
          rounds.filter((r) => defaultRoundKeys({ ...AS_NEEDED, schedule_unit: "day", schedule_every: 1 }).includes(r.key)).map((r) => r.id),
      ),
  );
  // Amount per ticked round, as typed; blank means "the dose above".
  const [roundDoses, setRoundDoses] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(initial?.round_doses ?? {}).map(([id, q]) => [id, q == null ? "" : String(q)]),
    ),
  );

  function tickDefaultsFor(s: RxSchedule | null) {
    const keys = defaultRoundKeys(s);
    setTicked(new Set(rounds.filter((r) => keys.includes(r.key)).map((r) => r.id)));
  }
  function toggleRound(id: string) {
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // The dose is entered in whichever unit the chosen medication uses.
  const selectedMedication = medications.find((m) => m.id === medicationId);
  const doseUnit = isAddingMedication
    ? newMedicationUnit
    : (selectedMedication?.dose_unit ?? null);

  // A prescription written at a clinic visit starts on the day of the visit
  // unless the user says otherwise.
  const [startTouched, setStartTouched] = useState(false);
  const [startDate, setStartDate] = useState(() => {
    if (initial) return initial.start_date;
    if (preselectedVisit) return visitDate(preselectedVisit);
    return "";
  });
  const [endDate, setEndDate] = useState(initial?.end_date ?? "");

  const [days, setDays] = useState(() =>
    scheduleToForm(
      initial
        ? {
            schedule_unit: initial.schedule_unit,
            schedule_every: initial.schedule_every,
            schedule_weekdays: initial.schedule_weekdays,
            schedule_month_days: initial.schedule_month_days,
          }
        : null,
      initial?.start_date ?? startDate,
    ),
  );
  const parsedDays = parseScheduleForm({
    unit: days.unit,
    every: days.every,
    weekdays: days.weekdays,
    monthDays: days.monthDays,
  });
  const schedule: RxSchedule | null = "schedule" in parsedDays ? parsedDays.schedule : null;
  const verdict = tickVerdict(schedule, ticked.size);

  const weight = latestWeight && latestWeight !== "hidden" ? latestWeight : null;
  const strength =
    !isAddingMedication && selectedMedication?.strength_value != null
      ? { value: Number(selectedMedication.strength_value), unit: selectedMedication.strength_unit }
      : null;
  function propose(typed: string, unit: StrengthUnit, medicationStrength = strength) {
    const proposed = proposeDose({
      perKg: Number(typed),
      perKgUnit: unit,
      weightKg: weight?.kg ?? null,
      strengthValue: medicationStrength?.value ?? null,
      strengthUnit: medicationStrength?.unit ?? null,
    });
    if (proposed != null) setDose(String(proposed));
  }
  const unitsMismatch = strength != null && (perKgUnit === "IU") !== (strength.unit === "IU");
  const overlap =
    mode === "create" && !isAddingMedication && medicationId && startDate
      ? overlappingCourses(courses, medicationId, startDate, endDate || null)
      : null;

  function handleClinicVisitChange(id: string) {
    if (startTouched || mode === "edit" || !id) return;
    const match = clinicVisits.find((a) => a.id === id);
    if (match) setStartDate(visitDate(match));
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-2xl flex-col gap-6">
      <ReturnToField />
      <input type="hidden" name="residentId" value={residentId} />
      {mode === "edit" && initial && (
        <input type="hidden" name="prescriptionId" value={initial.id} />
      )}

      <p className="text-sm text-muted">
        {t.prescriptions.forResident(residentDisplayName)}
      </p>
      {source && (
        <p className="text-sm text-muted">
          <input type="hidden" name="sourceAttachmentId" value={source.id} />
          {t.prescriptions.source.from}{" "}
          <a href={source.href} target="_blank" rel="noreferrer" className="text-primary hover:underline">
            {source.name}
          </a>
        </p>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="medicationId" className="text-sm font-medium text-muted">
          {t.prescriptions.medication} <span className="text-danger">*</span>
        </label>
        {isAddingMedication ? (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                id="newMedicationName"
                name="newMedicationName"
                required
                autoFocus={medications.length > 0}
                placeholder={t.prescriptions.newMedicationPlaceholder}
                className={`${inputClass} flex-1`}
              />
              {medications.length > 0 && (
                <RowActionButton
                  icon={ACTION_ICONS.clear}
                  label={t.prescriptions.chooseExistingMedication}
                  onClick={() => setIsAddingMedication(false)}
                />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="newMedicationUnit"
                className="text-sm font-medium text-muted"
              >
                {t.prescriptions.newMedicationUnit}
              </label>
              <UnitSelect
                list="medicines"
                id="newMedicationUnit"
                name="newMedicationUnit"
                value={newMedicationUnit}
                onChange={(e) => setNewMedicationUnit(e.target.value)}
                className={inputClass}
              />
              <p className="text-xs text-muted">
                {t.prescriptions.newMedicationUnitHint}
              </p>
            </div>
            <StrengthFields valueName="newStrengthValue" unitName="newStrengthUnit" className={inputClass} />
          </div>
        ) : (
          <select
            id="medicationId"
            name="medicationId"
            required
            value={medicationId}
            onChange={(e) => {
              if (e.target.value === "__new__") {
                setIsAddingMedication(true);
                setMedicationId("");
              } else {
                setMedicationId(e.target.value);
                const next = medications.find((m) => m.id === e.target.value);
                if (perKg && next?.strength_value != null) {
                  propose(perKg, perKgUnit, { value: Number(next.strength_value), unit: next.strength_unit });
                }
              }
            }}
            className={inputClass}
          >
            <option value="">{t.prescriptions.selectMedication}</option>
            {medications.map((m) => (
              <option key={m.id} value={m.id}>
                {medicationOptionLabel(t, m)}
              </option>
            ))}
            {canAddMedication && <option value="__new__">{t.prescriptions.addNewMedication}</option>}
          </select>
        )}
      </div>

      {overlap?.blocked && (
        <p role="alert" className="text-sm text-danger">
          {overlap.blocked.start_date === startDate
            ? t.prescriptions.courses.alreadyRecorded
            : t.prescriptions.courses.startsLater}
        </p>
      )}
      {overlap && !overlap.blocked && overlap.replaceable.length > 0 && (
        <div role="alert" className="flex flex-col gap-2 rounded border border-primary bg-primary/10 p-3 text-sm text-foreground">
          <p className="font-medium">{t.prescriptions.courses.running}</p>
          {overlap.replaceable.map((c) => (
            <label key={c.id} className="flex min-h-11 items-center gap-2 md:min-h-0">
              <input type="checkbox" name="replaceId" value={c.id} required className="h-5 w-5 shrink-0" />
              {t.prescriptions.courses.replace(formatDate(c.start_date, locale), c.dose_quantity)}
            </label>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 rounded border border-border p-3">
        <label htmlFor="perKg" className="text-sm font-medium text-muted">
          {t.prescriptions.perKg.label}
        </label>
        <div className="flex items-center gap-2">
          <input
            id="perKg"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={perKg}
            onChange={(e) => {
              setPerKg(e.target.value);
              propose(e.target.value, perKgUnit);
            }}
            className={`${inputClass} w-32`}
          />
          <select
            aria-label={t.prescriptions.strength.unit}
            value={perKgUnit}
            onChange={(e) => {
              setPerKgUnit(e.target.value as StrengthUnit);
              propose(perKg, e.target.value as StrengthUnit);
            }}
            className={inputClass}
          >
            {STRENGTH_UNITS.map((u) => (
              <option key={u} value={u}>{u}/kg</option>
            ))}
          </select>
        </div>
        <p className="text-xs text-muted">
          {weight
            ? t.prescriptions.perKg.weight(weight.kg, formatDate(weight.date, locale))
            : latestWeight === "hidden"
              ? t.prescriptions.perKg.weightHidden
              : t.prescriptions.perKg.noWeight}
        </p>
        {(medicationId || isAddingMedication) && (
          <p className="text-xs text-muted">
            {!strength
              ? t.prescriptions.perKg.noStrength
              : unitsMismatch
                ? t.prescriptions.perKg.unitMismatch
                : t.prescriptions.perKg.strength(strength.value, strength.unit ?? "", doseUnit ? doseUnitLabel(t, doseUnit) : "")}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="doseQuantity" className="text-sm font-medium text-muted">
            {t.prescriptions.dose}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="doseQuantity"
              name="doseQuantity"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="1"
              value={dose}
              onChange={(e) => setDose(e.target.value)}
              className={`${inputClass} w-full`}
            />
            {doseUnit && (
              <span className="shrink-0 text-sm text-muted">
                {doseUnitLabel(t, doseUnit)}
              </span>
            )}
          </div>
          {doseUnit && (
            <p className="text-xs text-muted">
              {t.prescriptions.doseHint(doseUnitLabel(t, doseUnit))}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted">{t.prescriptions.schedule}</span>
          <ScheduleDays
            value={days}
            startDate={startDate}
            onChange={(v) => {
              setDays(v);
              // Ticks follow the kind of schedule, not each edit within it: switching to or from as needed.
              const was = days.unit === "asNeeded";
              const now = v.unit === "asNeeded";
              if (was !== now) tickDefaultsFor(now ? AS_NEEDED : { ...AS_NEEDED, schedule_unit: "day", schedule_every: 1 });
            }}
          />
          <p className="text-xs text-muted">{t.prescriptions.scheduleHint}</p>
        </div>
      </div>

      {showsRoundTicks(schedule) && rounds.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-muted">{t.prescriptions.rounds}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {rounds.map((r) => (
              <label
                key={r.id}
                className="flex cursor-pointer items-center justify-center gap-2 rounded border border-border bg-surface px-3 py-4 text-base font-medium text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary/10"
              >
                <input
                  type="checkbox"
                  name="roundId"
                  value={r.id}
                  checked={ticked.has(r.id)}
                  onChange={() => toggleRound(r.id)}
                  className="h-5 w-5"
                />
                {r.name}
              </label>
            ))}
          </div>
          {rounds.some((r) => ticked.has(r.id)) && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {rounds
                .filter((r) => ticked.has(r.id))
                .map((r) => (
                  <label key={r.id} className="flex flex-col gap-1 text-xs text-muted">
                    {t.prescriptions.roundDose(r.name)}
                    <input
                      name={`roundDose_${r.id}`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={roundDoses[r.id] ?? ""}
                      onChange={(e) => setRoundDoses((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      className={inputClass}
                    />
                  </label>
                ))}
            </div>
          )}
          <p className="text-xs text-muted">{t.prescriptions.roundDosesHint}</p>
          {verdict === "none" && <p className="text-sm text-muted">{t.prescriptions.roundsNone}</p>}
          <p className="text-xs text-muted">{t.prescriptions.roundsHint}</p>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="startDate" className="text-sm font-medium text-muted">
            {t.prescriptions.startDate} <span className="text-danger">*</span>
          </label>
          <DateInput
            id="startDate"
            name="startDate"
            required
            value={startDate}
            onChange={(e) => {
              setStartTouched(true);
              setStartDate(e.target.value);
            }}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="endDate" className="text-sm font-medium text-muted">
            {t.prescriptions.endDate}
          </label>
          <OptionalDateInput
            id="endDate"
            name="endDate"
            label={t.prescriptions.endDate}
            value={endDate}
            min={startDate || undefined}
            onValueChange={setEndDate}
            className={inputClass}
          />
          <p className="text-xs text-muted">{t.prescriptions.endDateHint}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="clinicVisitId" className="text-sm font-medium text-muted">
          {t.prescriptions.linkedVisit}
        </label>
        <select
          id="clinicVisitId"
          name="clinicVisitId"
          defaultValue={initial?.clinic_visit_id ?? preselectedVisit?.id ?? ""}
          onChange={(e) => handleClinicVisitChange(e.target.value)}
          className={inputClass}
        >
          <option value="">{t.prescriptions.noLinkedVisit}</option>
          {clinicVisits.map((a) => (
            <option key={a.id} value={a.id}>
              {formatDate(a.appointment_date, locale)}
              {a.reason ? ` — ${a.reason}` : ""}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-muted">
          {t.prescriptions.notes}
        </label>
        <TagNoteField
          id="notes"
          name="notes"
          rows={3}
          placeholder={t.prescriptions.notesPlaceholder}
          defaultValue={initial?.notes ?? ""}
          className={inputClass}
          canTag={canTagNotes}
          initialTags={noteTags}
          selfId={residentId}
        />
      </div>

      <label className="flex min-h-11 items-start gap-2 text-sm text-foreground md:min-h-0">
        <input type="checkbox" name="ownerSupplied" defaultChecked={initial?.owner_supplied === true} className="mt-0.5 h-5 w-5 shrink-0" />
        <span className="flex flex-col">
          {t.prescriptions.ownerSupplied}
          <span className="text-xs text-muted">{t.prescriptions.ownerSuppliedHint}</span>
        </span>
      </label>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}

      <div className="flex items-center gap-4">
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save}
          disabled={pending}>
          {pending
            ? t.prescriptions.saving
            : mode === "create"
              ? t.prescriptions.saveButton
              : t.common.saveChanges}
        </ActionButton>
        <Link href={cancelHref} className="text-sm text-muted hover:text-foreground">
          {t.common.cancel}
        </Link>
      </div>
    </form>
  );
}
