// What a bill LINE asks for, by its type (#bdsln step 2), from the type's stored behaviour (bill_kinds.behaviour, 0535): a move
// never changes it. Delivery and general take the plain line. Pure and client-safe.
import type { KindRoute } from "./kinds";
import { ancestorIds } from "./kind-tree.ts";

export type EntryKind = { id: string; key: string; label: string; parentId: string | null; behaviour: KindRoute; vatRule: string; archived: boolean };
export type LineShape = "utility" | "treatment" | "maintenance" | "plain";

export function lineShape(kind: EntryKind | undefined): LineShape {
  if (kind?.behaviour === "utility") return "utility";
  if (kind?.behaviour === "visit") return "treatment";
  if (kind?.behaviour === "job") return "maintenance";
  return "plain";
}

/**
 * The types a line offers for a supplier: those the supplier has declared (and everything under them, at any depth),
 * or every type when it has declared none. `keep` stays offered whatever the supplier says, so a correction cannot drop it.
 */
export function kindsForSupplier(all: readonly EntryKind[], declared: readonly string[], keep?: string): EntryKind[] {
  const live = all.filter((k) => k.key !== "unallocated" && (!k.archived || k.id === keep));
  if (declared.length === 0) return live;
  // Discount and Deposit belong to any bill, whatever the supplier declared (#bdisc, #bdpst t8).
  const fits = (k: EntryKind) => k.id === keep || k.key === "discount" || k.key === "deposit" || [k.id, ...ancestorIds(all, k.id)].some((id) => declared.includes(id));
  const out = live.filter(fits);
  return out.length > 0 ? out : live;
}

/** What the VAT tick starts as: the same preset save_bill() applies. */
export function vatPreset(kind: EntryKind | undefined, vetSupplier: boolean): boolean {
  return kind?.vatRule === "vat" || (kind?.vatRule === "medication" && vetSupplier);
}
