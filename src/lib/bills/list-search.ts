/**
 * #onebx t2: the bills list's one search box. A bill matches when the text is in its invoice number or its supplier's name,
 * or when one of its lines names a matching animal or category, or carries the words. Matching ignores capitals.
 */
export type SearchKind = { id: string; parent_id: string | null; label: string; labels: Record<string, Record<string, string | null> | null | undefined> | null | undefined };

const has = (value: string | null | undefined, text: string) => !!value && value.toLowerCase().includes(text.toLowerCase());

/** A category and its sub-categories (Utilities takes Electricity with it). */
export function kindWithChildren(kinds: SearchKind[], id: string): string[] {
  return [id, ...kinds.filter((k) => k.parent_id === id).map((k) => k.id)];
}

/** Categories whose name, in any language, holds the text, with their sub-categories. */
export function matchingKindIds(kinds: SearchKind[], text: string): string[] {
  const hit = kinds.filter((k) => has(k.label, text) || Object.values(k.labels?.label ?? {}).some((v) => has(v, text)));
  return [...new Set(hit.flatMap((k) => kindWithChildren(kinds, k.id)))];
}

/** Rows where any text column but the id holds the text, so every name a record has is searched, in however many languages. */
export function matchingIds(rows: { id: string }[], text: string): string[] {
  return rows.filter((r) => Object.entries(r).some(([key, value]) => key !== "id" && typeof value === "string" && has(value, text))).map((r) => r.id);
}

export function billMatches(bill: { id: string; invoice_number: string | null; supplier_id: string | null }, text: string, supplierIds: Set<string>, lineBillIds: Set<string>): boolean {
  return has(bill.invoice_number, text) || (!!bill.supplier_id && supplierIds.has(bill.supplier_id)) || lineBillIds.has(bill.id);
}

/** The words as an ILIKE pattern, with the pattern characters taken literally. */
export const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
