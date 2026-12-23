"use client";

import { useWriteForm } from "@/lib/use-write-form";
import { ActionButton } from "@/components/ActionButton";
import { DateInput } from "@/components/DateInput";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { saveOrigin } from "../actions";

const FIELD = "w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export function OriginForm({ origin, canEdit }: { origin: { id: string; name: string; date: string | null; notes: string | null }; canEdit: boolean }) {
  const { t } = useI18n();
  const f = t.admin.origins.form;
  const [state, onSubmit, pending] = useWriteForm(saveOrigin, undefined);
  return (
    <form onSubmit={onSubmit} className="flex max-w-2xl flex-col gap-4 rounded border border-border bg-surface p-4">
      <input type="hidden" name="id" value={origin.id} />
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-sm font-medium text-muted">{f.name}</label>
        <input id="name" name="name" required defaultValue={origin.name} readOnly={!canEdit} className={FIELD} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="date" className="text-sm font-medium text-muted">{f.date}</label>
        <DateInput id="date" name="date" defaultValue={origin.date ?? ""} readOnly={!canEdit} className={FIELD} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-muted">{f.story}</label>
        <textarea id="notes" name="notes" rows={8} defaultValue={origin.notes ?? ""} readOnly={!canEdit} className={FIELD} />
        <p className="text-xs text-muted">{f.storyHint}</p>
      </div>
      {canEdit && (
        <div>
          <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.edit} disabled={pending}>
            {pending ? f.saving : f.save}
          </ActionButton>
        </div>
      )}
      {state && !state.ok && <p className="text-sm text-danger">{state.error}</p>}
      {state && state.ok && <p className="text-sm text-success">{state.success}</p>}
    </form>
  );
}
