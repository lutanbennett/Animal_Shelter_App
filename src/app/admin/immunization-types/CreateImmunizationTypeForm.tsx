"use client";

import { useWriteForm } from "@/lib/use-write-form";
import { LabelInputs } from "@/components/LabelInputs";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { createImmunizationType } from "./actions";

export function CreateImmunizationTypeForm({ idPrefix = "" }: { idPrefix?: string }) {
  const [state, onSubmit, pending] = useWriteForm(
    createImmunizationType,
    undefined,
  );
  const { t } = useI18n();

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-wrap items-end gap-3 rounded border border-border bg-surface p-4"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}name`} className="text-sm font-medium text-muted">
          {t.admin.immunizationTypes.createForm.name}
        </label>
        <input
          id={`${idPrefix}name`}
          name="name"
          required
          placeholder={t.admin.immunizationTypes.createForm.namePlaceholder}
          className="w-48 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
        />
      </div>
      <LabelInputs column="name" label={t.common.name} idPrefix={`${idPrefix}new`} />
      <div className="flex flex-col gap-1">
        <label
          htmlFor={`${idPrefix}intervalMonths`}
          className="text-sm font-medium text-muted"
        >
          {t.admin.immunizationTypes.createForm.intervalMonths}
        </label>
        <input
          id={`${idPrefix}intervalMonths`}
          name="intervalMonths"
          type="number"
          min={1}
          placeholder={t.admin.immunizationTypes.createForm.intervalPlaceholder}
          className="w-40 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
        />
        <span className="text-xs text-muted">
          {t.admin.immunizationTypes.createForm.intervalHint}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}cost`} className="text-sm font-medium text-muted">
          {t.admin.immunizationTypes.createForm.cost}
        </label>
        <input
          id={`${idPrefix}cost`}
          name="cost"
          type="number"
          min={0}
          step="0.01"
          inputMode="decimal"
          placeholder={t.admin.immunizationTypes.createForm.costPlaceholder}
          className="w-40 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
        />
        <span className="text-xs text-muted">
          {t.admin.immunizationTypes.createForm.costHint}
        </span>
      </div>
      <label className="flex items-center gap-2 pb-2 text-sm text-muted">
        <input
          type="checkbox"
          name="isMandatory"
          defaultChecked
          className="h-4 w-4 accent-primary"
        />
        {t.admin.immunizationTypes.createForm.mandatory}
      </label>
      <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.add} disabled={pending}>
        {pending
          ? t.common.creating
          : t.admin.immunizationTypes.createForm.addButton}
      </ActionButton>
      {state && !state.ok && (
        <p className="w-full text-sm text-danger">{state.error}</p>
      )}
      {state && state.ok && (
        <p className="w-full text-sm text-success">{state.success}</p>
      )}
    </form>
  );
}
