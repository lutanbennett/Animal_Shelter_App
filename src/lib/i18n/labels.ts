import type { Locale } from "./locales";
import { defaultLocale, locales } from "./locales";

/**
 * The shape of the `labels jsonb` column (0506) on every translatable table:
 * `{ <english column>: { <language>: text } }`, e.g. `{ name: { th: "..." } }`.
 * The English text stays in its own column; `labels` holds the OTHER languages,
 * so a third language is a new key, never a new column.
 */
export type Labels = Record<string, Record<string, string | null> | null | undefined> | null | undefined;

/**
 * The text stored for one column in one language, or null when there is none.
 * Empty and whitespace-only strings count as unset. Asking for the default
 * language (English) always answers null: that text lives in the column itself.
 */
export function labelIn(labels: Labels, column: string, locale: Locale): string | null {
  if (locale === defaultLocale) return null;
  const text = labels?.[column]?.[locale];
  return typeof text === "string" && text.trim() ? text.trim() : null;
}

/**
 * A label in the reader's language, falling back to the English column when
 * that language has none. This is the one fallback rule every caller inherits
 * (same as the old localLabel(): Thai when set and wanted, English otherwise).
 * A caller that needs to know the language is missing uses labelIn() instead.
 */
export function labelOr(
  labels: Labels,
  column: string,
  locale: Locale,
  english: string | null | undefined,
): string {
  return labelIn(labels, column, locale) ?? english ?? "";
}


/**
 * `labels` with one language's text for one column set (or removed, when the
 * text is empty). Every other column and language is kept, so writing Thai
 * never erases a third language. Pure: returns a new object. A write that
 * edits an existing row reads its current `labels` first and passes it here.
 */
export function withLabel(
  labels: Labels,
  column: string,
  locale: Locale,
  text: string | null | undefined,
): NonNullable<Labels> {
  const next: NonNullable<Labels> = { ...(labels ?? {}) };
  const forColumn = { ...(next[column] ?? {}) };
  const value = text?.trim();
  if (value) forColumn[locale] = value;
  else delete forColumn[locale];
  if (Object.keys(forColumn).length) next[column] = forColumn;
  else delete next[column];
  return next;
}

/**
 * One column of `labels`, re-keyed to `to` (default `name`). A view names its
 * place columns `enclosure_name` / `zone_name`; a screen that shows a place
 * only needs "its name", so the loader hands it `{ name, labels }` with the
 * text under `name`, and the screen asks `labelIn(x.labels, "name", locale)`.
 */
export function labelsAs(labels: Labels, from: string, to = "name"): NonNullable<Labels> {
  const text = labels?.[from];
  return text ? { [to]: text } : {};
}

/** The languages that hold a label beside the English column: every listed language but the default. */
export const labelLocales: Locale[] = locales.filter((l) => l !== defaultLocale);

/** One text per language for one column, e.g. `{ th: "..." }`. Empty text means "none". */
export type LabelValues = Record<string, string>;

/** The form field name a per-language input carries; `labelValuesFromForm` reads it back. */
export function labelFieldName(column: string, locale: string): string {
  return `label.${column}.${locale}`;
}

/** The per-language values of one column as they are stored today, one entry per listed language. */
export function labelValuesOf(labels: Labels, column: string): LabelValues {
  const out: LabelValues = {};
  for (const l of labelLocales) out[l] = labelIn(labels, column, l) ?? "";
  return out;
}

/** Read the per-language inputs of one column from a submitted form. A language the form drew no box for (the shelter has
 * not switched it on, #pgfx2 t7) is left out, so saving keeps what is stored for it. */
export function labelValuesFromForm(formData: FormData, column: string): LabelValues {
  const out: LabelValues = {};
  for (const l of labelLocales) {
    const v = formData.get(labelFieldName(column, l));
    if (v !== null) out[l] = typeof v === "string" ? v.trim() : "";
  }
  return out;
}

/** `labels` with every listed language of one column set from `values`; other columns and languages survive. */
export function withLabelValues(labels: Labels, column: string, values: LabelValues | null | undefined): NonNullable<Labels> {
  let next: NonNullable<Labels> = { ...(labels ?? {}) };
  for (const l of labelLocales) {
    if (values && l in values) next = withLabel(next, column, l, values[l]);
  }
  return next;
}

/** Every listed language's text for one column, joined for a read-only cell; empty when there is none. */
export function labelDisplay(labels: Labels, column: string): string {
  return labelLocales.map((l) => labelIn(labels, column, l)).filter(Boolean).join(" / ");
}

/**
 * The read half of every read-merge-write of a row's `labels` (CR-46, 2026-12-25). Hand it the
 * `select("labels")…maybeSingle()` query. A failed read comes back as `error`, and the caller MUST
 * refuse the save then: merging into an empty object would write back one language and erase every
 * other one in the row. A row that is simply not there reads as `labels: null` with no error.
 */
export async function readCurrentLabels(
  query: PromiseLike<{ data: { labels: Labels } | null; error: { message: string } | null }>,
): Promise<{ labels: Labels; error: { code?: string; message: string } | null }> {
  const { data, error } = await query;
  // The raw error: this file is in the browser bundle, so the server caller words it (dbErrorText).
  if (error) return { labels: null, error };
  return { labels: data?.labels ?? null, error: null };
}
