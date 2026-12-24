"use client";

import { labelFieldName, labelLocales, type LabelValues } from "@/lib/i18n/labels";

const inputClass =
  "w-56 rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** A language's own name in English ("Thai"), falling back to its code. */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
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
  return (
    <>
      {labelLocales.map((l) => {
        const id = `${idPrefix ?? "label"}-${column}-${l}`;
        const Field = rows ? "textarea" : "input";
        const input = (
          <Field
            id={id}
            rows={rows}
            name={labelFieldName(column, l)}
            lang={l}
            readOnly={readOnly || undefined}
            aria-label={bare ? `${label} (${languageName(l)})` : undefined}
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
              {label} ({languageName(l)})
            </label>
            {input}
          </div>
        );
      })}
    </>
  );
}
