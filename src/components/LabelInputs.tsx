"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Languages } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { labelFieldName, labelLocales, type LabelValues } from "@/lib/i18n/labels";
import type { Locale } from "@/lib/i18n/locales";

const inputClass =
  "w-56 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** The languages a second-language field is drawn for: those the shelter has switched on for its app or public website (#pgfx2 t7). */
export function useFieldLocales(): Locale[] {
  const { languages } = useI18n();
  return labelLocales.filter((l) => languages.app.includes(l) || languages.website.includes(l));
}

/** A language's name in the reader's language ("Thai", or "ไทย" for a Thai reader), falling back to its code. */
export function languageName(code: string, inLocale: string = "en"): string {
  try {
    return new Intl.DisplayNames([inLocale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * One input per listed language (every language but English) for one translated column (#mulng t9).
 * Uncontrolled with `defaultValues` (the form reads it with `labelValuesFromForm`), or controlled with
 * `values` + `onChange`. `label` is the column's name, e.g. "Name"; each field reads "Name (Thai)".
 */
export function LabelInputs({
  column,
  label,
  defaultValues,
  values,
  onChange,
  idPrefix,
  className,
  bare,
  rows,
  readOnly,
}: {
  column: string;
  label: string;
  defaultValues?: LabelValues;
  values?: LabelValues;
  onChange?: (locale: string, text: string) => void;
  idPrefix?: string;
  className?: string;
  /** No wrapping label or caption: for a table cell. */
  bare?: boolean;
  /** Draw a textarea of this many rows instead of a one-line input (a sentence or two of prose). */
  rows?: number;
  /** Show the text without letting it be typed (a language whose text is approved elsewhere). */
  readOnly?: boolean;
}) {
  const controlled = values !== undefined;
  const { locale } = useI18n();
  const shown = useFieldLocales();
  return (
    <>
      {shown.map((l) => {
        const id = `${idPrefix ?? "label"}-${column}-${l}`;
        const Field = rows ? "textarea" : "input";
        const input = (
          <Field
            id={id}
            rows={rows}
            name={labelFieldName(column, l)}
            lang={l}
            readOnly={readOnly || undefined}
            aria-label={bare ? `${label} (${languageName(l, locale)})` : undefined}
            className={className ?? inputClass}
            {...(controlled
              ? { value: values?.[l] ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange?.(l, e.target.value) }
              : { defaultValue: defaultValues?.[l] ?? "" })}
          />
        );
        if (bare) return <span key={l}>{input}</span>;
        return (
          <div key={l} className="flex flex-col gap-1">
            <label htmlFor={id} className="text-sm font-medium text-muted">
              {label} ({languageName(l, locale)})
            </label>
            {input}
          </div>
        );
      })}
    </>
  );
}

/**
 * Second-language boxes tucked behind an "Other languages" button (#pgfx2 t3), which says when one is filled in.
 * The boxes stay in the form while shut, so saving keeps what is in them. Nothing is drawn for a shelter with one language.
 */
export function OtherLanguages({ filled, children }: { filled: boolean; children: React.ReactNode }) {
  const { t } = useI18n();
  const shown = useFieldLocales();
  const [open, setOpen] = useState(false);
  if (shown.length === 0) return null;
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded border border-border px-3 text-sm font-medium text-foreground hover:bg-surface-hover"
      >
        <Languages aria-hidden="true" className="h-4 w-4" />
        {filled ? t.common.otherLanguagesFilled : t.common.otherLanguages}
        <Chevron aria-hidden="true" className="h-4 w-4" />
      </button>
      <div hidden={!open} className={open ? "grid gap-4 sm:grid-cols-2" : undefined}>
        {children}
      </div>
    </div>
  );
}
