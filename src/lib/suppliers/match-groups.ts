/**
 * Grouping the old free-text supplier strings (bill_accounts.supplier) so a person confirms one supplier branch per group
 * instead of one per string (#slocn). Plain data, no imports: the test loads it directly.
 * The strings are typed off receipts, so one shop is written many ways ("Mr. D.I.Y., Kad Farang branch 00048, Ban Waen" and
 * "Mr. D.I.Y. (Bangkok) Co., Ltd., Kad Farang Chiang Mai branch 00048"); the name before the first comma or bracket is what they share.
 */

export type UnmatchedAccount = { id: string; supplier: string; accountRef: string | null };
export type BranchChoice = { id: string; supplierName: string; name: string; branchCode: string | null };
export type MatchGroup = { key: string; strings: string[]; accountIds: string[]; suggestedId: string };

const NOISE = /\b(co|ltd|limited|company|pcl|plc|thailand|bangkok|the|shop|store|branch)\b/g;

/** The lower-cased shop name a string starts with, without punctuation or company suffixes. */
export function groupKey(text: string): string {
  const head = text.split(/[,(（]/)[0] ?? "";
  return head
    .toLowerCase()
    .replace(NOISE, " ")
    .replace(/[^a-z0-9฀-๿ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The branch numbers a string carries: "branch 00048", "สาขา 2", or a bare five-digit code. */
export function branchCodesIn(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(?:branch|สาขา)\s*(?:no\.?\s*)?(\d+)/gi)) out.add(m[1]);
  for (const m of text.matchAll(/\b(0\d{4})\b/g)) out.add(m[1]);
  return [...out];
}

const same = (a: string | null, b: string) => !!a && a.trim().replace(/^0+/, "") === b.replace(/^0+/, "");

/**
 * The branch most likely meant, or "" when there is no good guess (a person then picks, or leaves the group alone).
 * A branch of a supplier whose name matches the group is a candidate; a branch number found in the strings decides between two.
 * One candidate on its own is only suggested when the group has no branch number to contradict it.
 */
export function suggestBranch(key: string, strings: readonly string[], branches: readonly BranchChoice[]): string {
  if (!key) return "";
  const named = branches.filter((b) => {
    const k = groupKey(b.supplierName);
    return k !== "" && (k === key || k.includes(key) || key.includes(k));
  });
  if (named.length === 0) return "";
  const codes = strings.flatMap(branchCodesIn);
  const byCode = named.filter((b) => codes.some((c) => same(b.branchCode, c)));
  if (byCode.length === 1) return byCode[0].id;
  if (byCode.length > 1) return "";
  if (codes.length > 0) return "";
  return named.length === 1 ? named[0].id : "";
}

/** Unmatched accounts grouped by shop name, biggest group first; each group carries its suggestion. */
export function groupUnmatched(accounts: readonly UnmatchedAccount[], branches: readonly BranchChoice[]): MatchGroup[] {
  const by = new Map<string, { strings: Set<string>; ids: string[] }>();
  for (const a of accounts) {
    const key = groupKey(a.supplier) || a.supplier.trim().toLowerCase();
    const g = by.get(key) ?? { strings: new Set<string>(), ids: [] };
    g.strings.add(a.supplier.trim());
    g.ids.push(a.id);
    by.set(key, g);
  }
  return [...by.entries()]
    .map(([key, g]) => ({ key, strings: [...g.strings].sort(), accountIds: g.ids, suggestedId: suggestBranch(key, [...g.strings], branches) }))
    .sort((p, q) => q.accountIds.length - p.accountIds.length || p.key.localeCompare(q.key));
}
