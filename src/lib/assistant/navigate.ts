/**
 * Text navigation (#gotxt t1, t2): type where you want to go, and the system says where. No AI.
 *
 * Pure and client-safe. It scores a sentence against a CATALOGUE of pages (built on the server from the route registry, only
 * the pages the login's cards open: `navigate-catalogue.ts`) and against the resident names the login may already read. It
 * matches WORDS, not meaning, so an unusual sentence gets "none" until a model is switched on; the model later picks from the
 * same catalogue (#ainav t9). It opens a page or a form and saves nothing.
 */

export type NavPage = {
  path: string;
  /** The page's own title in English and Thai, from the registry's label. */
  title: string;
  titleTh: string;
  /** Everyday words for it, English and Thai: phrases, lower case. */
  words: string[];
  /** A form that adds something (path ends /new, or "add" in the title): offered only when the sentence asks to add. */
  isForm: boolean;
};

export type NavResident = { id: string; name: string; thaiName: string | null };

export type NavOption = { href: string; label: string };

export type NavResult =
  | { kind: "open"; option: NavOption }
  | { kind: "choose"; options: NavOption[] }
  | { kind: "none" };

const ADD_CUES = ["add", "new", "create", "enter", "log", "register", "เพิ่ม", "สร้าง", "ใหม่", "ลงทะเบียน"];
/** Words that carry no page. */
const STOP = new Set([
  "the", "a", "an", "to", "me", "my", "i", "want", "go", "show", "open", "see", "view", "look", "at", "take", "please",
  "of", "for", "on", "in", "can", "you", "let", "us", "s", "page", "screen", "list", "and",
]);
const PAGE_CUES = ["page", "record", "profile", "file", "open", "show", "see", "view", "go", "หน้า", "ประวัติ", "เปิด", "ดู", "ไป"];
const MIN_SCORE = 12;
const CLEAR_GAP = 8;
const MAX_OPTIONS = 3;

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, " ")
    .trim();
}

function stem(w: string): string {
  return w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w;
}

const hasThai = (s: string) => /[\u0E00-\u0E7F]/.test(s);

/** Tokens of a normalised English phrase, stemmed, stop words dropped (the add cues are kept: they separate a form from its list). */
function tokens(s: string): string[] {
  return norm(s)
    .split(" ")
    .filter((w) => w && !hasThai(w) && !STOP.has(w))
    .map(stem);
}

function phraseScore(phrase: string, sentenceTokens: Set<string>, compact: string): number {
  if (hasThai(phrase)) {
    const p = norm(phrase).replace(/ /g, "");
    return p && compact.includes(p) ? 10 + p.length : 0;
  }
  const pt = tokens(phrase);
  if (!pt.length) return 0;
  if (!pt.every((w) => sentenceTokens.has(w))) return 0;
  return pt.length * 10 + pt.join("").length;
}

function wantsForm(sentenceTokens: Set<string>, compact: string): boolean {
  return ADD_CUES.some((c) => (hasThai(c) ? compact.includes(c) : sentenceTokens.has(c)));
}

export function navigateRequest(
  sentence: string,
  pages: readonly NavPage[],
  residents: readonly NavResident[],
  locale: "en" | "th" | "lo" = "en",
): NavResult {
  const text = norm(sentence);
  if (!text) return { kind: "none" };
  const compact = text.replace(/ /g, "");
  const sTokens = new Set(tokens(sentence));
  const wantForm = wantsForm(new Set(norm(sentence).split(" ").map(stem)), compact);

  const scored: { option: NavOption; score: number }[] = [];

  // A resident, by name, with a word that says "their page" (so "Panda has eaten" is not a navigation).
  const pageCue = PAGE_CUES.some((c) => (hasThai(c) ? compact.includes(c) : text.split(" ").includes(c)));
  if (pageCue) {
    for (const r of residents) {
      const n = norm(r.name);
      const th = r.thaiName ? norm(r.thaiName).replace(/ /g, "") : "";
      const hit = (n && ` ${text} `.includes(` ${n} `)) || (th && compact.includes(th));
      if (hit) scored.push({ option: { href: `/residents/${r.id}`, label: locale === "th" && r.thaiName ? r.thaiName : r.name }, score: 60 + n.length });
    }
  }

  for (const p of pages) {
    let best = 0;
    for (const phrase of [p.title, p.titleTh, ...p.words]) best = Math.max(best, phraseScore(phrase, sTokens, compact));
    if (best === 0) continue;
    if (p.isForm) best += wantForm ? 15 : -1000;
    else if (wantForm) best -= 5;
    if (best >= MIN_SCORE) scored.push({ option: { href: p.path, label: locale === "th" && p.titleTh ? p.titleTh : p.title }, score: best });
  }

  scored.sort((a, b) => b.score - a.score || a.option.href.localeCompare(b.option.href));
  if (!scored.length) return { kind: "none" };
  const top = scored[0];
  const second = scored[1];
  if (!second || top.score - second.score >= CLEAR_GAP) return { kind: "open", option: top.option };
  const options = scored.filter((s) => top.score - s.score < CLEAR_GAP).slice(0, MAX_OPTIONS).map((s) => s.option);
  return options.length === 1 ? { kind: "open", option: options[0] } : { kind: "choose", options };
}
