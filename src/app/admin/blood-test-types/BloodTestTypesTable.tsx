"use client";

import { ActionButton } from "@/components/ActionButton";
import { labelValuesOf, labelDisplay, type LabelValues, type Labels } from "@/lib/i18n/labels";
import { LabelInputs } from "@/components/LabelInputs";
import { useConfirm } from "@/components/ConfirmProvider";
import { Fragment, useState, useTransition } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { ACTION_ICONS } from "@/components/hub-icons";
import { RowActionButton } from "@/components/RowAction";
import { useWriteCall } from "@/lib/use-write-form";
import {
  deleteBloodTestType,
  mergeBloodTestType,
  updateBloodTestType,
} from "./actions";

export type BloodTestTypeRow = {
  id: string;
  name: string;
  labels: Labels;
  /** Every blood test logged with it — any at all blocks delete. */
  blood_test_count: number;
};

const inputClass =
  "w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary";

function BloodTestTypeRowItem({
  bloodTestType,
  mergeTargets,
}: {
  bloodTestType: BloodTestTypeRow;
  mergeTargets: BloodTestTypeRow[];
}) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const p = t.admin.bloodTestTypes;
  const [name, setName] = useState(bloodTestType.name);
  const [nameLabels, setNameLabels] = useState<LabelValues>(labelValuesOf(bloodTestType.labels, "name"));
  const [mode, setMode] = useState<"view" | "edit" | "merge">("view");
  const [mergeInto, setMergeInto] = useState("");
  const [message, setMessage] = useState<
    { type: "error" | "success"; text: string } | null
  >(null);
  const [isPending, startTransition] = useTransition();
  // ONE useWriteCall PER ACTION, never shared: an id kept from an unknown Save and
  // then sent to Delete is the same id against a different action, which
  // claim_write_request() refuses outright (0292).
  const writeSave = useWriteCall();
  const writeDelete = useWriteCall();
  const writeMerge = useWriteCall();

  function reset() {
    setName(bloodTestType.name);
    setNameLabels(labelValuesOf(bloodTestType.labels, "name"));
    setMergeInto("");
    setMode("view");
  }

  function handleSave() {
    setMessage(null);
    startTransition(async () => {
      const result = await writeSave((requestId) => updateBloodTestType(bloodTestType.id, requestId, { name, nameLabels }));
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMode("view");
      setMessage({ type: "success", text: t.common.saved });
    });
  }

  async function handleDelete() {
    if (!await confirm({ body: p.deleteConfirm(bloodTestType.name), confirmLabel: t.common.delete })) return;
    setMessage(null);
    startTransition(async () => {
      const result = await writeDelete((requestId) => deleteBloodTestType(bloodTestType.id, requestId));
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
      }
    });
  }

  async function handleMerge() {
    const target = mergeTargets.find((row) => row.id === mergeInto);
    if (!target) return;
    if (
      !await confirm({ body: p.mergeConfirm(
          bloodTestType.name,
          target.name,
          bloodTestType.blood_test_count,
        ) })
    ) {
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const result = await writeMerge((requestId) => mergeBloodTestType(bloodTestType.id, requestId, target.id));
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
      }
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
                className={`${inputClass} min-w-48`}
              />
              <div className="flex flex-col gap-1"><LabelInputs bare column="name" label="Name" idPrefix="row" values={nameLabels} onChange={(l, v) => setNameLabels((p) => ({ ...p, [l]: v }))} className="w-48 rounded border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary" /></div>
            </div>
          ) : (
            <div className="flex flex-col">
              <span className="font-medium text-foreground">
                {bloodTestType.name}
              </span>
              {labelDisplay(bloodTestType.labels, "name") && (
                <span lang="th" className="text-sm text-foreground">
                  {labelDisplay(bloodTestType.labels, "name")}
                </span>
              )}
            </div>
          )}
        </td>
        <td className="px-4 py-2 text-muted">
          {p.table.bloodTestCount(bloodTestType.blood_test_count)}
        </td>
        <td className="px-4 py-2">
          <div className="flex flex-wrap items-center gap-2">
            {mode === "edit" && (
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
                  aria-label={p.merge.into}
                  className={`${inputClass} w-auto min-w-40`}
                >
                  <option value="">{p.merge.pickTarget}</option>
                  {mergeTargets.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
                <ActionButton icon={ACTION_ICONS.merge} variant="primary" compact disabled={isPending || !mergeInto} onClick={handleMerge}>
                  {p.merge.button}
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
                  subject={bloodTestType.name}
                  icon={ACTION_ICONS.edit}
                />
                <RowActionButton
                  disabled={mergeTargets.length === 0}
                  onClick={() => setMode("merge")}
                  label={p.merge.open}
                  subject={bloodTestType.name}
                  icon={ACTION_ICONS.merge}
                />
                <RowActionButton
                  disabled={isPending || bloodTestType.blood_test_count > 0}
                  hint={bloodTestType.blood_test_count > 0
                      ? p.errors.hasBloodTests(bloodTestType.blood_test_count)
                      : undefined}
                  onClick={handleDelete}
                  label={t.common.delete}
                  subject={bloodTestType.name}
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
          <td colSpan={3} className="px-4 pb-2 text-xs text-muted">
            {p.merge.hint}
          </td>
        </tr>
      )}
      {message && (
        <tr>
          <td
            colSpan={3}
            className={`px-4 pb-2 text-xs ${
              message.type === "error" ? "text-danger" : "text-success"
            }`}
          >
            {message.text}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function BloodTestTypesTable({
  bloodTestTypes,
}: {
  bloodTestTypes: BloodTestTypeRow[];
}) {
  const { t } = useI18n();
  const p = t.admin.bloodTestTypes;

  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">{p.table.name}</th>
            <th className="px-4 py-2 font-medium">{p.table.bloodTests}</th>
            <th className="px-4 py-2 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {bloodTestTypes.map((bloodTestType) => (
            <BloodTestTypeRowItem
              key={bloodTestType.id}
              bloodTestType={bloodTestType}
              mergeTargets={bloodTestTypes.filter(
                (row) => row.id !== bloodTestType.id,
              )}
            />
          ))}
          {bloodTestTypes.length === 0 && (
            <tr>
              <td colSpan={3} className="px-4 py-6 text-center text-muted">
                {p.table.noTypes}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
