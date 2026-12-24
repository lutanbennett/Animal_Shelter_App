import type { Locale } from "@/lib/i18n/locales";
import type { ProductPageContent } from "@/lib/site/product-content";

/**
 * The product FAQ's stored form (#fqcon). Rows of page "faq" in the product content store (0441): no new table, no new editor
 * pattern. Per question id: `q.<id>` and `a.<id>` (English and Thai side by side) and `src.<id>` (the record the answer was
 * written from, English column only, shown to editors and never drawn). `order` holds the live ids, as a JSON array in its `en`
 * column. A question taken off the page keeps its rows and only leaves `order`, so removal is recoverable and never silent.
 * Until the first save there is no `order` row, and the dictionary's questions (ids d0, d1, …) are the page: an empty store
 * changes nothing. Once `order` exists the store is the only source; the dictionary text is then just the seed it started from.
 */
export const FAQ_PAGE = "faq";
export const FAQ_ORDER_KEY = "order";

export type FaqItem = { id: string; q: string; a: string; qTh: string; aTh: string; /** Approved text per listed language (#mulng t11); qTh and aTh are its Thai. */ qTr: Record<string, string>; aTr: Record<string, string>; source: string };
export type FaqSeed = { q: string; a: string };

const nonBlank = (m: Record<string, string> | undefined) => Object.fromEntries(Object.entries(m ?? {}).filter(([, v]) => v.trim() !== ""));
const seedId = (i: number) => `d${i}`;

export function parseOrder(content: ProductPageContent): string[] | null {
  const raw = content.get(FAQ_ORDER_KEY)?.en;
  if (raw === undefined) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Every question the store holds, live or removed, as editable items. With no `order` row the seeds are the live ones. */
export function faqItems(content: ProductPageContent, en: readonly FaqSeed[], th: readonly FaqSeed[], sources: readonly string[] = []): { live: FaqItem[]; removed: FaqItem[] } {
  const order = parseOrder(content);
  const seeded = (i: number): FaqItem => ({ id: seedId(i), q: en[i].q, a: en[i].a, qTh: th[i]?.q ?? "", aTh: th[i]?.a ?? "", qTr: { th: th[i]?.q ?? "" }, aTr: { th: th[i]?.a ?? "" }, source: sources[i] ?? "" });
  const stored = (id: string): FaqItem => {
    const s = en.findIndex((_, i) => seedId(i) === id);
    const seed = s >= 0 ? seeded(s) : null;
    const g = (p: string) => content.get(`${p}.${id}`);
    return { id, q: g("q")?.en ?? seed?.q ?? "", a: g("a")?.en ?? seed?.a ?? "", qTh: g("q")?.th ?? seed?.qTh ?? "", aTh: g("a")?.th ?? seed?.aTh ?? "", qTr: { ...(seed?.qTr ?? {}), ...nonBlank(g("q")?.tr) }, aTr: { ...(seed?.aTr ?? {}), ...nonBlank(g("a")?.tr) }, source: g("src")?.en ?? seed?.source ?? "" };
  };
  if (order === null) return { live: en.map((_, i) => seeded(i)), removed: [] };
  const ids = new Set<string>();
  for (const k of content.keys()) {
    const m = /^(?:q|a|src)\.(.+)$/.exec(k);
    if (m) ids.add(m[1]);
  }
  const live = order.map(stored);
  const removed = [...ids].filter((id) => !order.includes(id)).sort().map(stored);
  return { live, removed };
}

/** What a visitor reads: Thai that has not been approved reads as the English (widen, never narrow), and a blank question is skipped. */
export function faqForReader(content: ProductPageContent, locale: Locale, en: readonly FaqSeed[], th: readonly FaqSeed[]): FaqSeed[] {
  const { live } = faqItems(content, en, th);
  const pick = (x: string, tr: Record<string, string>) => (locale !== "en" && tr[locale]?.trim() ? tr[locale] : x);
  return live.map((i) => ({ q: pick(i.q, i.qTr), a: pick(i.a, i.aTr) })).filter((i) => i.q.trim() !== "");
}

/** The lines to save for a whole list: every item's rows plus the order. One atomic call writes them. English only: the Thai is queued and approved elsewhere (#ptxlq). */
export function faqLines(live: readonly FaqItem[], removed: readonly FaqItem[]) {
  const lines: { page: string; key: string; en: string }[] = [];
  for (const i of [...live, ...removed]) {
    lines.push({ page: FAQ_PAGE, key: `q.${i.id}`, en: i.q });
    lines.push({ page: FAQ_PAGE, key: `a.${i.id}`, en: i.a });
    lines.push({ page: FAQ_PAGE, key: `src.${i.id}`, en: i.source });
  }
  lines.push({ page: FAQ_PAGE, key: FAQ_ORDER_KEY, en: JSON.stringify(live.map((i) => i.id)) });
  return lines;
}

export const newFaqId = () => `n${Date.now().toString(36)}`;

/** Where each seeded answer came from (docs/decisions/2026-12-01-product-faq.md), in the dictionary's order. Editors see and change it. */
export const FAQ_SEED_SOURCES: readonly string[] = [
  "Product home page claim (#cjtwo); production since 2026-09",
  "Google sign-in is the only button in production; Microsoft built, off (2026-11-30-microsoft-signin-beside-google.md)",
  "Per-shelter policies, 0392 (2026-11-16-dev-and-ci-send-the-shelter-header.md)",
  "The shelter's own Drive (2026-11-30-offboarding-a-shelter.md)",
  "2026-10-12-daily-backup-prune-by-age.md; 2026-09-30-backup-encryption.md; 2026-11-09-restore-risk-settled.md",
  "2026-11-25-product-site-language.md",
  "2026-11-30-offboarding-a-shelter.md; #offbd answers of 2026-12-01",
  "Nothing written down: a conversation on enquiry (2026-12-01-product-faq.md, left out deliberately)",
];
