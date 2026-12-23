"use client";

import { useWriteForm } from "@/lib/use-write-form";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { addRememberedResidentName, addRememberedStockName } from "../actions";

/** One press confirms one name. The page draws it only when the login holds what the action asks (resident.record at edit, or stock.delivery / stock.purchasing at edit). */
export function AddNameForm({ kind, options, canAdd = false }: { kind: "animal" | "stock"; options: { id: string; label: string }[]; canAdd?: boolean }) {
  const [state, onSubmit, pending] = useWriteForm(kind === "animal" ? addRememberedResidentName : addRememberedStockName, undefined);
  const { t } = useI18n();
  const r = t.management.suppliers.remembered;
  if (!canAdd) return null;
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input name="name" aria-label={r.addName} placeholder={r.addName} required className="rounded border border-border bg-surface px-2 py-1 text-sm" />
      <select name={kind === "animal" ? "resident_id" : "diet_type_id"} required defaultValue="" aria-label={kind === "animal" ? r.animal : r.stockItem} className="rounded border border-border bg-surface px-2 py-1 text-sm">
        <option value="" disabled>{kind === "animal" ? r.pickAnimal : r.pickIngredient}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <ActionButton type="submit" compact icon={ACTION_ICONS.add} disabled={pending}>{r.addButton}</ActionButton>
      {state && !state.ok && <span role="alert" className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}
