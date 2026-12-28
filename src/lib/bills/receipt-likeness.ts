/**
 * Which suppliers a new receipt looks like (#rcsim t2, docs/decisions/2026-12-28-receipt-likeness-search.md). Pure: no model, no database.
 * A phone number beats a shop name, and a shop name beats the words on the receipt. One supplier's score is its best receipt's.
 */

export type ReceiptQuery = { text?: string | null; phones?: readonly string[]; shopNames?: readonly string[] };

export type PastReceipt = {
  shelterId: string;
  attachmentId: string;
  billId: string;
  billDate: string | null;
  supplierId: string;
  supplierName: string;
  text: string | null;
  phones: readonly string[];
  shopNames: readonly string[];
  /** The bill's lines: what kind each was, and what it cost. */
  lines: readonly { kindId: string; amount: number | null }[];
};

export type MatchedReceipt = { attachmentId: string; billId: string; billDate: string | null; score: number; by: ("phone" | "shop_name" | "words")[] };
export type KindShare = { kindId: string; share: number };
export type SupplierSuggestion = {
  supplierId: string;
  supplierName: string;
  score: number;
  receipts: MatchedReceipt[];
  /** The kind that takes the largest share of those receipts' bills, or null when none has a priced line. */
  billKindId: string | null;
  /** How those bills were usually split by kind; the shares add up to 1. */
  split: KindShare[];
};

export const PHONE_SCORE = 100;
export const NAME_SCORE = 10;
/** Words alone suggest a supplier only from this likeness (0..1) up. */
export const MIN_WORD_LIKENESS = 0.2;
/** A phone or name printed on more suppliers' receipts than this (the shelter's own, a shopping centre's) identifies nobody. */
export const MAX_SUPPLIERS_PER_CLUE = 2;
export const MAX_SUGGESTIONS = 3;
const MAX_RECEIPTS_SHOWN = 5;
/** A stored name shorter than this is not looked for inside the new receipt's text. */
const MIN_NAME_IN_TEXT = 5;

export function normalPhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("66") && d.length >= 10) d = `0${d.slice(2)}`;
  return d.length >= 6 ? d : null;
}

/** Lower case, letters, marks (Thai vowels and tones) and digits only. */
export const normalName = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");

const segmenter = new Intl.Segmenter("th", { granularity: "word" });

/** The words of a receipt, Thai included. Numbers are left out: amounts and dates say nothing about who sold. */
export function words(text: string | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const s of segmenter.segment((text ?? "").normalize("NFKC").toLowerCase())) {
    if (s.isWordLike && s.segment.length >= 2 && !/^[\p{N}.,:]+$/u.test(s.segment)) out.add(s.segment);
  }
  return out;
}

/** Phones given, plus any run of digits in the text: it only ever counts when it equals a stored phone. */
function queryPhones(q: ReceiptQuery): Set<string> {
  const runs = q.text?.match(/\+?\d[\d -]{6,}\d/g) ?? [];
  return new Set([...(q.phones ?? []), ...runs].map(normalPhone).filter((p): p is string => p !== null));
}

/** The clues that appear on the receipts of too many suppliers to mean anything. */
function commonClues(past: readonly PastReceipt[], of: (r: PastReceipt) => (string | null)[]): Set<string> {
  const by = new Map<string, Set<string>>();
  for (const r of past) for (const v of of(r)) if (v) by.set(v, (by.get(v) ?? new Set()).add(r.supplierId));
  return new Set([...by].filter(([, s]) => s.size > MAX_SUPPLIERS_PER_CLUE).map(([v]) => v));
}

function splitOf(receipts: readonly PastReceipt[]): KindShare[] {
  // One bill, one vote, however many of its pages matched.
  const bills = new Map(receipts.map((r) => [r.billId, r.lines]));
  const sum = new Map<string, number>();
  let counted = 0;
  for (const lines of bills.values()) {
    const priced = lines.filter((l) => (l.amount ?? 0) > 0);
    const total = priced.reduce((s, l) => s + l.amount!, 0);
    if (!total) continue;
    counted += 1;
    for (const l of priced) sum.set(l.kindId, (sum.get(l.kindId) ?? 0) + l.amount! / total);
  }
  return [...sum].map(([kindId, s]) => ({ kindId, share: s / counted })).sort((a, b) => b.share - a.share || a.kindId.localeCompare(b.kindId));
}

/**
 * Up to three suppliers for the new receipt, best first. Only receipts of `shelterId` are considered (row security has already
 * kept the rest away; this is the second lock). `excludeBillIds` leaves bills out, so a test does not find the receipt itself.
 */
export function rankReceipts(
  query: ReceiptQuery,
  past: readonly PastReceipt[],
  { shelterId, excludeBillIds = [] }: { shelterId: string; excludeBillIds?: readonly string[] },
): SupplierSuggestion[] {
  const left = new Set(excludeBillIds);
  const own = past.filter((r) => r.shelterId === shelterId && !left.has(r.billId));

  const commonPhones = commonClues(own, (r) => r.phones.map(normalPhone));
  const commonNames = commonClues(own, (r) => r.shopNames.map(normalName));
  const phones = queryPhones(query);
  const names = new Set((query.shopNames ?? []).map(normalName).filter(Boolean));
  const inText = normalName(query.text ?? "");

  // Rare words weigh more than the ones every receipt prints.
  const docs = own.map((r) => words(r.text));
  const seenIn = new Map<string, number>();
  for (const d of docs) for (const w of d) seenIn.set(w, (seenIn.get(w) ?? 0) + 1);
  const weight = (w: string) => Math.log(1 + own.length / (seenIn.get(w) ?? 1));
  const total = (set: Set<string>) => [...set].reduce((s, w) => s + weight(w), 0);
  const asked = words(query.text);
  const askedTotal = total(asked);

  const found = new Map<string, { receipt: PastReceipt; match: MatchedReceipt }[]>();
  own.forEach((r, i) => {
    const phone = r.phones.some((p) => {
      const n = normalPhone(p);
      return n !== null && !commonPhones.has(n) && phones.has(n);
    });
    const name = r.shopNames.some((s) => {
      const n = normalName(s);
      return n !== "" && !commonNames.has(n) && (names.has(n) || (n.length >= MIN_NAME_IN_TEXT && inText.includes(n)));
    });
    const shared = total(new Set([...docs[i]].filter((w) => asked.has(w))));
    const likeness = shared ? shared / Math.sqrt(askedTotal * total(docs[i])) : 0;
    if (!phone && !name && likeness < MIN_WORD_LIKENESS) return;
    const by: MatchedReceipt["by"] = [];
    if (phone) by.push("phone");
    if (name) by.push("shop_name");
    if (likeness >= MIN_WORD_LIKENESS) by.push("words");
    const score = (phone ? PHONE_SCORE : 0) + (name ? NAME_SCORE : 0) + likeness;
    const match = { attachmentId: r.attachmentId, billId: r.billId, billDate: r.billDate, score, by };
    found.set(r.supplierId, [...(found.get(r.supplierId) ?? []), { receipt: r, match }]);
  });

  return [...found]
    .map(([supplierId, hits]) => {
      hits.sort((a, b) => b.match.score - a.match.score || (b.match.billDate ?? "").localeCompare(a.match.billDate ?? ""));
      const split = splitOf(hits.map((h) => h.receipt));
      return {
        supplierId,
        supplierName: hits[0].receipt.supplierName,
        score: hits[0].match.score,
        count: hits.length,
        receipts: hits.slice(0, MAX_RECEIPTS_SHOWN).map((h) => h.match),
        billKindId: split[0]?.kindId ?? null,
        split,
      };
    })
    .sort((a, b) => b.score - a.score || b.count - a.count || a.supplierName.localeCompare(b.supplierName))
    .slice(0, MAX_SUGGESTIONS)
    .map(({ count: _count, ...s }) => s);
}
