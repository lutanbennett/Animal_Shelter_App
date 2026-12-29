"use client";

import { useState } from "react";
import { useWriteForm } from "@/lib/use-write-form";
import { ActionButton } from "@/components/ActionButton";
import { DateInput } from "@/components/DateInput";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { saveOrigin } from "../actions";

const FIELD = "w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export type WebsiteStory = "none" | "same" | "separate";
const CHOICES: WebsiteStory[] = ["none", "same", "separate"];

type Origin = {
  id: string; name: string; date: string | null; notes: string | null;
  website_story: WebsiteStory; website_story_text: string | null; website_story_public: string | null; text_approval: string | null;
};

export function OriginForm({ origin, canEdit }: { origin: Origin; canEdit: boolean }) {
  const { t } = useI18n();
  const f = t.admin.origins.form;
  const w = f.website;
  const a = t.textApproval;
  const [state, onSubmit, pending] = useWriteForm(saveOrigin, undefined);
  const [choice, setChoice] = useState<WebsiteStory>(origin.website_story);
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
      <fieldset className="flex flex-col gap-2" disabled={!canEdit}>
        <legend className="text-sm font-medium text-muted">{w.legend}</legend>
        {CHOICES.map((c) => (
          <label key={c} className="flex items-center gap-2 text-sm text-foreground">
            <input type="radio" name="websiteStory" value={c} checked={choice === c} onChange={() => setChoice(c)} />
            {w.choices[c]}
          </label>
        ))}
        <p className="text-sm font-medium text-foreground">{w.publicWarning}</p>
      </fieldset>
      {/* Kept in the form while hidden, so choosing another option never loses the separate text. */}
      <div className={choice === "separate" ? "flex flex-col gap-1" : "hidden"}>
        <label htmlFor="websiteStoryText" className="text-sm font-medium text-muted">{w.text}</label>
        <textarea id="websiteStoryText" name="websiteStoryText" rows={8} defaultValue={origin.website_story_text ?? ""} readOnly={!canEdit} className={FIELD} />
      </div>
      {origin.website_story_public && (
        <p className="text-sm text-muted">
          {origin.text_approval === "public_ok" ? a.statusApproved : origin.text_approval === "private_only" ? a.statusPrivate : a.statusWaiting}
        </p>
      )}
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
