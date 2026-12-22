"use client";

import { useWriteForm } from "@/lib/use-write-form";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { deleteRememberedName, deleteRememberedResidentName } from "../actions";

/** Drawn only by a page that checked the activity its action asks: suppliers.directory at edit for a supplier name, resident.record at edit for an animal name. */
export function DeleteNameButton({ id, animal = false }: { id: string; animal?: boolean }) {
  const [state, onSubmit, pending] = useWriteForm(animal ? deleteRememberedResidentName : deleteRememberedName, undefined);
  const { t } = useI18n();
  return (
    <form onSubmit={onSubmit} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <ActionButton type="submit" variant="danger" compact icon={ACTION_ICONS.delete} disabled={pending}>
        {t.management.suppliers.remembered.delete}
      </ActionButton>
      {state && !state.ok && <span role="alert" className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}
