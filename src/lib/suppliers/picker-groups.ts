/** Grouping for the supplier picker (#spfav). Pure and client-safe. A supplier with several types shows under each; none goes under Other. */
export type PickerSupplier = { id: string; name: string };
export type PickerType = { id: string; label: string };
export type PickerGroup = { id: string; label: string; suppliers: PickerSupplier[] };

export const OTHER = "__other__";

export function groupByType(suppliers: readonly PickerSupplier[], types: readonly PickerType[], typeIds: Record<string, string[]>, otherLabel: string): PickerGroup[] {
  const known = new Set(types.map((t) => t.id));
  const groups: PickerGroup[] = types.map((t) => ({ id: t.id, label: t.label, suppliers: [] }));
  const byId = new Map(groups.map((g) => [g.id, g]));
  const other: PickerGroup = { id: OTHER, label: otherLabel, suppliers: [] };
  for (const s of suppliers) {
    const held = (typeIds[s.id] ?? []).filter((id) => known.has(id));
    if (held.length === 0) other.suppliers.push(s);
    else for (const id of held) byId.get(id)!.suppliers.push(s);
  }
  return [...groups, other].filter((g) => g.suppliers.length > 0);
}

const fold = (text: string) => text.normalize("NFC").toLowerCase();

/** Every word typed must appear in the name. */
export function matchesName(name: string, query: string): boolean {
  const haystack = fold(name);
  return fold(query).split(/\s+/).filter(Boolean).every((w) => haystack.includes(w));
}
