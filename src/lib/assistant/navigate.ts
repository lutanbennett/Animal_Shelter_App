/**
 * Text navigation (#gotxt t1, t2): type where you want to go, and the system says where. No AI.
 *
 * Pure and client-safe. It scores a sentence against a CATALOGUE of pages (built on the server from the route registry, only
 * the pages the login's cards open: `navigate-catalogue.ts`) and against the resident names the login may already read. It
 * matches WORDS, not meaning, so an unusual sentence gets "none" until a model is switched on; the model later picks from the
 * same catalogue (#ainav t9). It opens a page or a form and saves nothing.
 */

import { defaultLocale } from "@/lib/i18n/locales";

export type NavPage = {
  path: string;
  /** Where it opens when that is more than the path (a queue carries its filter). */
  href?: string;
  /** A hand-written job or queue entry's stable id (#ainav t5); absent on a page. */
  id?: string;
  kind?: "page" | "job" | "queue";
  /** The page's own title in every language the app has, by locale, from the registry's label. */
  labels: Record<string, string>;
  /** Everyday words for it, in any language: phrases, lower case. */
  words: string[];
  /** A form that adds something (path ends /new, or "add" in the title): offered only when the sentence asks to add. */
  isForm: boolean;
};

/** A resident the login may read: the name, and any other names they are known by (another language). */
export type NavResident = { id: string; name: string; altNames: string[] };

export type NavOption = { href: string; label: string };

export type NavResult =
  | { kind: "open"; option: NavOption }
  | { kind: "choose"; options: NavOption[] }
  | { kind: "none" };

const ADD_CUES = ["add", "new", "create", "enter", "log", "register", "arrived", "มาส่ง", "เพิ่ม", "สร้าง", "ใหม่", "ลงทะเบียน"];
/** Words that carry no page. */
const STOP = new Set([
  "the", "a", "an", "to", "me", "my", "i", "want", "go", "show", "open", "see", "view", "look", "at", "take", "please",
  "of", "for", "on", "in", "can", "you", "let", "us", "s", "page", "screen", "list", "and",
]);
const PAGE_CUES = ["page", "record", "profile", "file", "open", "show", "see", "view", "go", "หน้า", "ประวัติ", "เปิด", "ดู", "ไป"];
const MIN_SCORE = 12;
const CLEAR_GAP = 8;
const MAX_OPTIONS = 3;
/** A settings page shares its name with the working page (Enclosures, Diets); it ranks below unless settings are asked for. */
const SETTINGS_CUES = ["setting", "settings", "setup", "import", "admin", "ตั้งค่า", "นำเข้า"];
/** Words that say what is wanted done, which outweigh the thing also named ("report a repair to the kennel door"). */
const ACTION_PHRASES = ["แจ้งซ่อม"];

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function stem(w: string): string {
  return w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w;
}

/** A word in a script that does not put spaces between words (Thai, Lao): matched as text, not as tokens. */
const unspaced = (s: string) => /[^\x00-\x7f]/.test(s);

/** Tokens of a normalised English phrase, stemmed, stop words dropped (the add cues are kept: they separate a form from its list). */
function tokens(s: string): string[] {
  return norm(s)
    .split(" ")
    .filter((w) => w && !unspaced(w) && !STOP.has(w))
    .map(stem);
}

function phraseScore(phrase: string, sentenceTokens: Set<string>, compact: string): number {
  if (unspaced(phrase)) {
    const p = norm(phrase).replace(/ /g, "");
    return p && compact.includes(p) ? 10 + p.length : 0;
  }
  const pt = tokens(phrase);
  if (!pt.length) return 0;
  if (!pt.every((w) => sentenceTokens.has(w))) return 0;
  return pt.length * 10 + pt.join("").length;
}

function wantsForm(sentenceTokens: Set<string>, compact: string): boolean {
  return ADD_CUES.some((c) => (unspaced(c) ? compact.includes(c) : sentenceTokens.has(c)));
}

export function navigateRequest(
  sentence: string,
  pages: readonly NavPage[],
  residents: readonly NavResident[],
  locale: string = defaultLocale,
): NavResult {
  const text = norm(sentence);
  if (!text) return { kind: "none" };
  const compact = text.replace(/ /g, "");
  const sTokens = new Set(tokens(sentence));
  const wantForm = wantsForm(new Set(text.split(" ").map(stem)), compact) || ` ${text} `.includes(" put in ");

  const wantSettings = SETTINGS_CUES.some((c) => (unspaced(c) ? compact.includes(c) : text.split(" ").includes(c)));

  const scored: { option: NavOption; score: number }[] = [];

  // A resident, by name, with a word that says "their page" (so "Panda has eaten" is not a navigation).
  const pageCue = PAGE_CUES.some((c) => (unspaced(c) ? compact.includes(c) : text.split(" ").includes(c)));
  if (pageCue) {
    for (const r of residents) {
      const n = norm(r.name);
      const alts = r.altNames.map((a) => norm(a).replace(/ /g, "")).filter(Boolean);
      const hit = (n && ` ${text} `.includes(` ${n} `)) || alts.some((a) => compact.includes(a));
      if (hit) scored.push({ option: { href: `/residents/${r.id}`, label: r.name }, score: 60 + n.length });
    }
  }

  for (const p of pages) {
    let best = 0;
    for (const phrase of [...Object.values(p.labels), ...p.words]) best = Math.max(best, phraseScore(phrase, sTokens, compact));
    if (best === 0) continue;
    if (p.isForm) best += wantForm ? 15 : -1000;
    else if (wantForm) best -= 5;
    if (best < MIN_SCORE) continue;
    if (ACTION_PHRASES.some((a) => p.words.includes(a) && compact.includes(a))) best += CLEAR_GAP;
    if (!wantSettings && p.path.startsWith("/admin/")) best -= CLEAR_GAP;
    scored.push({ option: { href: p.href ?? p.path, label: p.labels[locale] || p.labels[defaultLocale] || p.path }, score: best });
  }

  scored.sort((a, b) => b.score - a.score || a.option.href.localeCompare(b.option.href));
  if (!scored.length) return { kind: "none" };
  const top = scored[0];
  const second = scored[1];
  if (!second || top.score - second.score >= CLEAR_GAP) return { kind: "open", option: top.option };
  const options = scored.filter((s) => top.score - s.score < CLEAR_GAP).slice(0, MAX_OPTIONS).map((s) => s.option);
  return options.length === 1 ? { kind: "open", option: options[0] } : { kind: "choose", options };
}

/**
 * The answer to a "which of these?" question (#ainav t7). The question is the `choose` result above; this reads the NEXT typed
 * sentence against the options that were offered, and only them (so only what the login may open is ever in play).
 * - names one (a word of its label, or "the first/second/third", "1/2/3") -> open that one;
 * - "either", "both", "all", "doesn't matter" -> the union, every offered option, labelled, each openable (not a second question);
 * - anything else -> none, so the caller falls back to ordinary handling and never asks again.
 * A model can later fill the same turn by returning one of these three results.
 */
export type NavAnswer =
  | { kind: "open"; option: NavOption }
  | { kind: "all"; options: NavOption[] }
  | { kind: "none" };

const ALL_WORDS = ["either", "both", "all", "any", "whichever", "doesnt matter", "does not matter", "dont mind", "ได้หมด", "ทั้งสอง", "ทั้งหมด", "อะไรก็ได้", "ก็ได้", "แล้วแต่", "ไม่เป็นไร"];
const ORDINALS: string[][] = [
  ["first", "1", "แรก", "อันแรก", "ที่หนึ่ง", "ที่ 1"],
  ["second", "2", "สอง", "อันที่สอง", "ที่สอง", "ที่ 2"],
  ["third", "3", "สาม", "อันที่สาม", "ที่สาม", "ที่ 3"],
];

export function answerChoice(answer: string, options: readonly NavOption[]): NavAnswer {
  const text = norm(answer);
  if (!text || options.length < 2) return { kind: "none" };
  const compact = text.replace(/ /g, "");
  const words = new Set(text.split(" "));
  const has = (c: string) => (unspaced(c) ? compact.includes(norm(c).replace(/ /g, "")) : ` ${text} `.includes(` ${norm(c)} `));

  // A label word beats the ordinals and "either": naming a thing is the strongest answer.
  const named = options.filter((o) => {
    const lt = tokens(o.label);
    const ln = norm(o.label).replace(/ /g, "");
    const hit = lt.filter((w) => w.length > 2 && new Set(tokens(answer)).has(w));
    return (lt.length > 0 && hit.length > 0) || (unspaced(o.label) && ln && compact.includes(ln));
  });
  // Words shared by every option (e.g. "receipt") name none of them in particular.
  const distinct = named.length === 1 || (named.length > 1 && named.length < options.length) ? named : [];
  if (distinct.length === 1) return { kind: "open", option: distinct[0] };

  if (ALL_WORDS.some(has)) return { kind: "all", options: [...options] };
  for (let i = 0; i < Math.min(options.length, ORDINALS.length); i++) {
    if (ORDINALS[i].some((c) => (unspaced(c) ? compact.includes(norm(c).replace(/ /g, "")) : words.has(norm(c))))) return { kind: "open", option: options[i] };
  }
  return { kind: "none" };
}
