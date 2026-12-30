"use client";

import { ActionButton } from "@/components/ActionButton";
import { labelValuesOf, labelDisplay, type LabelValues, type Labels } from "@/lib/i18n/labels";
import { LabelInputs } from "@/components/LabelInputs";
import { StrengthFields } from "@/components/StrengthFields";
import { useConfirm } from "@/components/ConfirmProvider";
import { Fragment, useState, useTransition } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { doseUnitLabel } from "@/lib/i18n/enum-labels";
import { UnitSelect } from "@/components/UnitSelect";
import { ACTION_ICONS } from "@/components/hub-icons";
import { RowActionButton } from "@/components/RowAction";
import { useWriteCall } from "@/lib/use-write-form";
import { deleteMedication, mergeMedication, updateMedicationDefinition } from "./actions";

/** One row of Settings → Medications: the option-list half of a medication. */
export type MedicationDefinitionRow = {
  id: string;
  name: string;
  labels: Labels;
  dose_unit: string;
  strength_value: number | null;
  strength_unit: string | null;
  /** Every prescription ever written for it — any at all blocks delete. */
  prescription_count: number;
};

/** name, unit, prescriptions, actions. */
const COLUMNS = 4;

const inputClass =
  "w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary";

function MedicationRowItem({
  medication,
  mergeTargets,
}: {
  medication: MedicationDefinitionRow;
  /** Other medications with the same unit — the only valid merge targets. */
  mergeTargets: MedicationDefinitionRow[];
}) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const m = t.management.medications;
  const [name, setName] = useState(medication.name);
  const [nameLabels, setNameLabels] = useState<LabelValues>(labelValuesOf(medication.labels, "name"));
  const [doseUnit, setDoseUnit] = useState(medication.dose_unit);
  const [strengthValue, setStrengthValue] = useState(medication.strength_value == null ? "" : String(medication.strength_value));
  const [strengthUnit, setStrengthUnit] = useState(medication.strength_unit ?? "mg");
  const [mode, setMode] = useState<"view" | "edit" | "merge">("view");
  const [mergeInto, setMergeInto] = useState("");
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  // ONE useWriteCall PER ACTION, never shared (0292 refuses one id against two actions).
  const writeSave = useWriteCall();
  const writeDelete = useWriteCall();
  const writeMerge = useWriteCall();

  function reset() {
    setName(medication.name);
    setNameLabels(labelValuesOf(medication.labels, "name"));
    setDoseUnit(medication.dose_unit);
    setStrengthValue(medication.strength_value == null ? "" : String(medication.strength_value));
    setStrengthUnit(medication.strength_unit ?? "mg");
    setMergeInto("");
    setMode("view");
  }

  async function handleSave() {
    // The unit is what every prescription's dose is measured in, so
    // changing it rewrites their meaning (0027). Make that explicit.
    if (doseUnit !== medication.dose_unit && medication.prescription_count > 0) {
      const ok = await confirm({
        body: m.unitChangeConfirm(
          medication.name,
          medication.prescription_count,
          doseUnitLabel(t, medication.dose_unit),
          doseUnitLabel(t, doseUnit),
        ),
      });
      if (!ok) return;
    }
    setMessage(null);
    startTransition(async () => {
      const result = await writeSave((requestId) => updateMedicationDefinition(medication.id, requestId, { name, nameLabels, doseUnit, strengthValue, strengthUnit }));
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMode("view");
      setMessage({ type: "success", text: t.common.saved });
    });
  }

  async function handleDelete() {
    if (!(await confirm({ body: m.deleteConfirm(medication.name), confirmLabel: t.common.delete }))) return;
    setMessage(null);
    startTransition(async () => {
      const result = await writeDelete((requestId) => deleteMedication(medication.id, requestId));
      if (!result.ok) setMessage({ type: "error", text: result.error });
    });
  }

  async function handleMerge() {
    const target = mergeTargets.find((row) => row.id === mergeInto);
    if (!target) return;
    if (!(await confirm({ body: m.mergeConfirm(medication.name, target.name, medication.prescription_count) }))) {
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const result = await writeMerge((requestId) => mergeMedication(medication.id, requestId, target.id));
      // This row disappears on revalidation; nothing to reset.
      if (!result.ok) setMessage({ type: "error", text: result.error });
    });
  }

  const editing = mode === "edit";

  return (
    <Fragment>
      <tr className="align-top hover:bg-surface-hover">
        <td className="px-4 py-2">
          {editing ? (
            <div className="flex flex-col gap-1">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-label={m.table.name}
                className={`${inputClass} min-w-48`}
              />
              <div className="flex flex-col gap-1"><LabelInputs bare column="name" label="Name" idPrefix="row" values={nameLabels} onChange={(l, v) => setNameLabels((p) => ({ ...p, [l]: v }))} className="w-48 rounded border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary" /></div>
            </div>
          ) : (
            <div className="flex flex-col">
              <span className="font-medium text-foreground">{medication.name}</span>
              {labelDisplay(medication.labels, "name") && (
                <span lang="th" className="text-sm text-foreground">
                  {labelDisplay(medication.labels, "name")}
                </span>
              )}
            </div>
          )}
        </td>
        <td className="px-4 py-2">
          {editing ? (
            <div className="flex flex-col gap-1">
              <UnitSelect
                list="medicines"
                current={medication.dose_unit}
                value={doseUnit}
                onChange={(e) => setDoseUnit(e.target.value)}
                aria-label={m.table.unit}
                className={`${inputClass} min-w-32`}
              />
              <StrengthFields
                value={strengthValue}
                unit={strengthUnit}
                onValue={setStrengthValue}
                onUnit={setStrengthUnit}
                className={inputClass}
              />
            </div>
          ) : (
            <div className="flex flex-col text-muted">
              <span>{doseUnitLabel(t, medication.dose_unit)}</span>
              {medication.strength_value != null && (
                <span className="text-xs">{medication.strength_value} {medication.strength_unit}</span>
              )}
            </div>
          )}
        </td>
        <td className="px-4 py-2 text-muted">{m.table.prescriptionCount(medication.prescription_count)}</td>
        <td className="px-4 py-2">
          <div className="flex flex-wrap items-center gap-2 md:min-w-[16rem]">
            {editing && (
              <>
                <ActionButton icon={ACTION_ICONS.save} variant="primary" compact disabled={isPending} onClick={handleSave}>
                  {t.common.save}
                </ActionButton>
                <ActionButton icon={ACTION_ICONS.clear} compact disabled={isPending} onClick={reset}>
                  {t.common.cancel}
                </ActionButton>
              </>
            )}
            {mode === "merge" && (
              <>
                <select
                  value={mergeInto}
                  onChange={(e) => setMergeInto(e.target.value)}
                  aria-label={m.merge.into}
                  className={`${inputClass} w-auto min-w-40`}
                >
                  <option value="">{m.merge.pickTarget}</option>
                  {mergeTargets.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
                <ActionButton icon={ACTION_ICONS.merge} variant="primary" compact disabled={isPending || !mergeInto} onClick={handleMerge}>
                  {m.merge.button}
                </ActionButton>
                <ActionButton icon={ACTION_ICONS.clear} compact disabled={isPending} onClick={reset}>
                  {t.common.cancel}
                </ActionButton>
              </>
            )}
            {mode === "view" && (
              <>
                <RowActionButton
                  onClick={() => setMode("edit")}
                  label={t.common.edit}
                  subject={medication.name}
                  icon={ACTION_ICONS.edit}
                />
                <RowActionButton
                  disabled={mergeTargets.length === 0}
                  onClick={() => setMode("merge")}
                  label={m.merge.open}
                  hint={mergeTargets.length === 0 ? m.merge.noTargets : undefined}
                  subject={medication.name}
                  icon={ACTION_ICONS.merge}
                />
                <RowActionButton
                  disabled={isPending || medication.prescription_count > 0}
                  onClick={handleDelete}
                  label={t.common.delete}
                  hint={
                    medication.prescription_count > 0
                      ? m.errors.hasPrescriptions(medication.prescription_count)
                      : undefined
                  }
                  subject={medication.name}
                  icon={ACTION_ICONS.delete}
                  tone="danger"
                />
              </>
            )}
          </div>
        </td>
      </tr>
      {mode === "merge" && (
        <tr>
          <td colSpan={COLUMNS} className="px-4 pb-2 text-xs text-muted">
            {m.merge.hint}
          </td>
        </tr>
      )}
      {message && (
        <tr>
          <td
            colSpan={COLUMNS}
            className={`px-4 pb-2 text-xs ${message.type === "error" ? "text-danger" : "text-success"}`}
          >
            {message.text}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function MedicationsTable({
  medications,
  mergeCandidates = medications,
}: {
  medications: MedicationDefinitionRow[];
  /** Where merge targets come from, when the table shows only some rows (the medicine page shows one). */
  mergeCandidates?: MedicationDefinitionRow[];
}) {
  const { t } = useI18n();
  const m = t.management.medications;

  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">{m.table.name}</th>
            <th className="px-4 py-2 font-medium">{m.table.unit}</th>
            <th className="px-4 py-2 font-medium">{m.table.prescriptions}</th>
            <th className="px-4 py-2 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {medications.map((medication) => (
            <MedicationRowItem
              key={medication.id}
              medication={medication}
              mergeTargets={mergeCandidates.filter(
                (row) => row.id !== medication.id && row.dose_unit === medication.dose_unit,
              )}
            />
          ))}
          {medications.length === 0 && (
            <tr>
              <td colSpan={COLUMNS} className="px-4 py-6 text-center text-muted">
                {m.table.noMedications}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
