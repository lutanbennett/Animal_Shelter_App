import { proseGroup, type LabelItem, type Show } from "./labels";
import type { TranslationStatus, TranslationQueueRow } from "./types";

/** Missing = nobody has written it yet. A machine draft is a proposal a person can approve, so it counts as proposed (#rvhub t4). */
export const PROSE_MISSING: TranslationStatus[] = ["pending"];

export function proseShown(status: TranslationStatus, show: Show) {
  if (show === "all") return true;
  if (show === "stale") return status === "stale";
  // Prose "draft" = a machine wrote it and nobody has read it: it waits for approval, so it is proposed.
  if (show === "proposed") return status === "draft";
  return PROSE_MISSING.includes(status);
}

/** A proposal is waiting on this label, whatever its live Thai says (0293). */
export function hasDraft(item: Pick<LabelItem, "draft_text_th">) {
  return !!item.draft_text_th;
}

/**
 * "Shown as typed" is a deliberate answer: it is only listed under All, and never counted as missing. Waiting lists every label
 * carrying a proposal, including one that already has Thai and a proposed change to it.
 */
export function labelShown(item: LabelItem, show: Show) {
  if (show === "all") return true;
  if (show === "proposed") return hasDraft(item);
  return item.status === show;
}

export type Counts = { missing: number; stale: number; asTyped: number; proposed: number };

/** The per-section counts over EVERY row, so the page can send only the rows that are shown and still tell the whole picture. */
export function countByGroup(prose: TranslationQueueRow[], labels: LabelItem[]): Record<string, Counts> {
  const out: Record<string, Counts> = {};
  const entry = (key: string) => (out[key] ??= { missing: 0, stale: 0, asTyped: 0, proposed: 0 });
  for (const row of prose) {
    const c = entry(proseGroup(row.table_name));
    if (PROSE_MISSING.includes(row.status)) c.missing++;
    if (row.status === "stale") c.stale++;
    if (row.status === "draft") c.proposed++;
  }
  for (const item of labels) {
    const c = entry(item.label_group);
    if (item.status === "missing") c.missing++;
    if (item.status === "stale") c.stale++;
    if (item.status === "as_typed") c.asTyped++;
    if (hasDraft(item)) c.proposed++;
  }
  return out;
}
