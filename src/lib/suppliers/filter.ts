import type { SupplierKindOption } from "@/lib/suppliers/kinds";

/**
 * The Suppliers list's search and kind filter (#sfind). Runs in the browser over the rows already loaded: the list has no
 * limit, and one PostgREST .or() cannot reach both suppliers and supplier_locations.
 */
export type SearchableBranch = { name: string; branch_code: string | null; suburb: string | null; address: string | null };

export type SearchableSupplier = {
  name: string;
  phone: string | null;
  email: string | null;
  line_id: string | null;
  messenger_id: string | null;
  whatsapp: string | null;
  address: string | null;
  notes: string | null;
  kind_ids: string[];
  branches: SearchableBranch[];
};

const fold = (text: string) => text.normalize("NFC").toLowerCase();

/** Every word typed must appear somewhere on the supplier or one of its branches. */
export function matchesSearch(supplier: SearchableSupplier, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const { name, phone, email, line_id, messenger_id, whatsapp, address, notes, branches } = supplier;
  const haystack = fold(
    [name, phone, email, line_id, messenger_id, whatsapp, address, notes, ...branches.flatMap((b) => [b.name, b.branch_code, b.suburb, b.address])]
      .filter(Boolean)
      .join("\n"),
  );
  return words.every((word) => haystack.includes(word));
}

/** The chosen kind with every group it sits in and everything under it. */
export function relatedKinds(options: SupplierKindOption[], kindId: string): Set<string> {
  const related = new Set([kindId]);
  const at = options.findIndex((o) => o.id === kindId);
  if (at < 0) return related;
  // Options are in tree order (loadSupplierKindOptions): the groups above are the nearest shallower ones before it.
  for (let i = at - 1, depth = options[at].depth; i >= 0 && depth > 0; i--) {
    if (options[i].depth < depth) {
      related.add(options[i].id);
      depth = options[i].depth;
    }
  }
  for (let i = at + 1; i < options.length && options[i].depth > options[at].depth; i++) related.add(options[i].id);
  return related;
}

/** A supplier that has declared no kinds sells every kind (0523), so it matches whichever is chosen. */
export function matchesKind(supplier: Pick<SearchableSupplier, "kind_ids">, related: Set<string> | null): boolean {
  if (!related || supplier.kind_ids.length === 0) return true;
  return supplier.kind_ids.some((id) => related.has(id));
}
