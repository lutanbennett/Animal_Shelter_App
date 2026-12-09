import type { Locale } from "./locales";
import { defaultLocale } from "./locales";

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

/** The Thai of a label, for the places that still address Thai by name (editor panels, the queue). */
export function labelTh(labels: Labels, column: string): string | null {
  return labelIn(labels, column, "th");
}
