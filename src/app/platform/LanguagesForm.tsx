"use client";

import { useState, useTransition } from "react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { defaultLocale, locales } from "@/lib/i18n/locales";
import { useWriteCall } from "@/lib/use-write-form";
import { setShelterLanguages } from "./actions";

export type LanguagesRow = { shelter_id: string; app_languages: string[]; website_languages: string[] };

/**
 * Which language buttons a shelter's app and public website draw (#lngav, 0658). English is always on. Product-admin only
 * and needs the second step; product_admin_set_shelter_languages(), not this form, is the gate.
 */
export function LanguagesForm({ shelterId, row, canWrite }: { shelterId: string; row: LanguagesRow | undefined; canWrite: boolean }) {
  const { t } = useI18n();
  const p = t.admin.productAdmin;
  const names = t.admin.website.languages.names;
  const call = useWriteCall();
  const [pending, startTransition] = useTransition();
  const [app, setApp] = useState<string[]>(row?.app_languages ?? [defaultLocale]);
  const [website, setWebsite] = useState<string[]>(row?.website_languages ?? [defaultLocale]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const lists = [
    { key: "app", label: p.languagesApp, value: app, set: setApp },
    { key: "website", label: p.languagesWebsite, value: website, set: setWebsite },
  ];
  return (
    <form
      className="flex max-w-xl flex-col gap-2 border-t border-border pt-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        startTransition(async () => {
          const r = await call((id) => setShelterLanguages(shelterId, app, website, id));
          setMsg({ ok: r.ok, text: r.ok ? p.languagesSet : (r.error ?? "") });
        });
      }}
    >
      <h3 className="text-sm font-semibold text-foreground">{p.languagesTitle}</h3>
      <span className="max-w-prose text-xs text-muted">{p.languagesNote}</span>
      {lists.map((list) => (
        <fieldset key={list.key} className="flex flex-wrap items-center gap-4">
          <legend className="text-sm text-foreground">{list.label}</legend>
          {locales.map((l) => (
            <label key={l} className="flex min-h-11 items-center gap-2 text-sm text-foreground md:min-h-9">
              <input
                type="checkbox"
                name={`${list.key}_${l}`}
                checked={l === defaultLocale || list.value.includes(l)}
                disabled={!canWrite || l === defaultLocale}
                onChange={(e) => list.set((v) => (e.target.checked ? [...v, l] : v.filter((x) => x !== l)))}
              />
              {names[l]}
            </label>
          ))}
        </fieldset>
      ))}
      {canWrite && (
        <div>
          <ActionButton icon={ACTION_ICONS.save} variant="primary" compact type="submit" disabled={pending}>
            {p.languagesSave}
          </ActionButton>
        </div>
      )}
      {msg && (
        <p role="status" className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
