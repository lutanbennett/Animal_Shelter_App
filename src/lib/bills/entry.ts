// What a bill LINE asks for, by its type (#bdsln step 2). Keyed by bill_kinds.key, a kind's own or its parent's, and a type the
// table does not know takes the plain line. Pure and client-safe.

export type EntryKind = { id: string; key: string; label: string; parentId: string | null; vatRule: string; archived: boolean };
export type LineShape = "utility" | "treatment" | "maintenance" | "plain";

export function lineShape(kind: EntryKind | undefined, all: readonly EntryKind[]): LineShape {
  if (!kind) return "plain";
  const parent = all.find((k) => k.id === kind.parentId);
  const is = (key: string) => kind.key === key || parent?.key === key;
  if (is("utilities")) return "utility";
  if (is("vet_appointment")) return "treatment";
  if (is("maintenance")) return "maintenance";
  return "plain";
}

/**
 * The types a line offers for a supplier: those the supplier has declared (and their sub-types, or the group above one),
 * or every type when it has declared none. `keep` stays offered whatever the supplier says, so a correction cannot drop it.
 */
export function kindsForSupplier(all: readonly EntryKind[], declared: readonly string[], keep?: string): EntryKind[] {
  const live = all.filter((k) => k.key !== "unallocated" && (!k.archived || k.id === keep));
  if (declared.length === 0) return live;
  const fits = (k: EntryKind) => k.id === keep || declared.includes(k.id) || (k.parentId != null && declared.includes(k.parentId));
  const out = live.filter(fits);
  return out.length > 0 ? out : live;
}

/** What the VAT tick starts as: the same preset save_bill() applies. */
export function vatPreset(kind: EntryKind | undefined, vetSupplier: boolean): boolean {
  return kind?.vatRule === "vat" || (kind?.vatRule === "medication" && vetSupplier);
}
