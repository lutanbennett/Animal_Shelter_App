"use client";

import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useWriteForm } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { saveShelterLanguages } from "./actions";

/** `canEdit` is website.content, the activity saveShelterLanguages asks. English is always kept, so it is shown ticked and fixed. */
export function ShelterLanguages({ languages, canEdit = false }: { languages: string[]; canEdit?: boolean }) {
  const [state, onSubmit, pending] = useWriteForm(saveShelterLanguages, undefined);
  const { t } = useI18n();
  const v = t.admin.website.languages;
  if (!canEdit) return null;
  const options: { key: string; label: string }[] = [
    { key: "en", label: v.en },
    { key: "th", label: v.th },
    { key: "lo", label: v.lo },
  ];
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded border border-border bg-surface p-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{v.heading}</h2>
        <p className="text-sm text-muted">{v.subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {options.map((o) => (
          <label key={o.key} className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              name={`lang_${o.key}`}
              defaultChecked={languages.includes(o.key)}
              disabled={o.key === "en"}
            />
            {o.label}
          </label>
        ))}
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save} disabled={pending}>
          {pending ? t.common.saving : t.common.saveChanges}
        </ActionButton>
      </div>
      {state && !state.ok && <p className="text-sm text-danger">{state.error}</p>}
      {state && state.ok && <p className="text-sm text-success">{state.success}</p>}
    </form>
  );
}
