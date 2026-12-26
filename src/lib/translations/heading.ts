import type { TranslationQueueRow } from "./types";

const MAX = 80;

/**
 * A card's heading (#trnam t1): the record's name, else the text to be translated, trimmed.
 * Never the row id — a code is not a heading. The kind's plain name is shown beside it by the page.
 */
export function recordHeading(row: Pick<TranslationQueueRow, "record_label" | "source_text" | "table_name">): string {
  const label = row.record_label?.trim();
  if (label) return label;
  const text = row.source_text.replace(/\s+/g, " ").trim();
  if (!text) return row.table_name.replace(/_/g, " ");
  return text.length > MAX ? `${text.slice(0, MAX - 1).trimEnd()}…` : text;
}
