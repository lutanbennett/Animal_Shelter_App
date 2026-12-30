"use client";

import { useWriteForm } from "@/lib/use-write-form";
import { LabelInputs } from "@/components/LabelInputs";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { createBloodTestType } from "./actions";

export function CreateBloodTestTypeForm({ idPrefix = "" }: { idPrefix?: string }) {
  const [state, onSubmit, pending] = useWriteForm(
    createBloodTestType,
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
          {t.admin.bloodTestTypes.createForm.name}
        </label>
        <input
          id={`${idPrefix}name`}
          name="name"
          required
          placeholder={t.admin.bloodTestTypes.createForm.namePlaceholder}
          className="w-64 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
        />
      </div>
      <LabelInputs column="name" label={t.common.name} idPrefix={`${idPrefix}new`} />
      <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.add} disabled={pending}>
        {pending
          ? t.common.creating
          : t.admin.bloodTestTypes.createForm.addButton}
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
