// Which bill accounts a bill of one kind lists first (#skind). Two facts can say an account fits: the one kind the account
// itself is keyed to (bill_accounts.kind_id), and the kinds its supplier has declared (supplier_kinds, 0523). A supplier
// that has declared nothing has not narrowed anything, so its accounts read exactly as they did before. Nothing here hides an
// account: the ones that do not fit are listed under their own heading (#bkmak).

export type KindedAccount = { id: string; kindId: string | null; supplierKindIds?: string[] };

/** `ancestors` are the groups the kind sits in (ancestorIds): an account set up for a group covers everything under it. */
export function accountFits(a: KindedAccount, kindId: string, ancestors: readonly string[]): boolean {
  const matches = (id: string) => id === kindId || ancestors.includes(id);
  // No kind chosen yet: there is nothing to narrow by, so only the account's own key counts, as before.
  if (!kindId) return !a.kindId;
  if (a.kindId && matches(a.kindId)) return true;
  const declared = a.supplierKindIds ?? [];
  return declared.length > 0 ? declared.some(matches) : !a.kindId;
}

/** `keep` is the account already chosen, which stays in the first list whatever it was set up for. */
export function splitByKind<A extends KindedAccount>(accounts: A[], kindId: string, ancestors: readonly string[], keep?: string) {
  const fits = (a: A) => a.id === keep || accountFits(a, kindId, ancestors);
  return { fitting: accounts.filter(fits), others: accounts.filter((a) => !fits(a)) };
}

/** What an account under the other heading was set up for: its own key, else what its supplier declared. */
export function setUpFor(a: KindedAccount, kindName: Map<string, string>): string {
  const ids = a.kindId ? [a.kindId] : (a.supplierKindIds ?? []);
  return ids.map((id) => kindName.get(id)).filter(Boolean).join(", ");
}

/** supplier_kinds rows as supplier id → kind ids. */
export function kindsBySupplier(rows: { supplier_id: string; kind_id: string }[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const r of rows) out.set(r.supplier_id, [...(out.get(r.supplier_id) ?? []), r.kind_id]);
  return out;
}
