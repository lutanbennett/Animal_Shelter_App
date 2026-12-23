"use client";

import { useWriteForm } from "@/lib/use-write-form";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { deleteRememberedStockName } from "../actions";

/** Drawn only when canForget holds, which the page sets from can(perms, "stock.delivery or stock.purchasing at edit): what deleteRememberedStockName asks. */
export function DeleteStockNameButton({ id, canForget = false }: { id: string; canForget?: boolean }) {
  const [state, onSubmit, pending] = useWriteForm(deleteRememberedStockName, undefined);
  const { t } = useI18n();
  if (!canForget) return null;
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
