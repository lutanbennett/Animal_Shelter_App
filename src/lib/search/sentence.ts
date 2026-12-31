/**
 * #onebx t3: a sentence, in English or Thai, becomes filters. No AI and no network: fixed words, dates and amounts,
 * matched against names the caller supplies (categories, suppliers, animals). Pure, so #fchat can reuse it.
 * What it cannot read is returned in `unread` and is never guessed.
 */
/** `word`: a word of the page's own ("profile pictures"), so typing just that is a filter, not a name to search for. */
/**
 * `part`: the head words of a place ("zone", "โซน"). Some of its name beside one of them finds it, so "middle zone" finds
 * "Middle Zone - Green". A part that fits several places is refused unless the page takes several of that kind (`many`).
 */
export type Named = { kind: string; id: string; names: string[]; word?: boolean; part?: string[] };

export type ReadOptions = {
  today: string;
  named: Named[];
  /** Words this page can ignore, instead of the bills list's. */
  filler?: string[];
  thaiFiller?: string[];
  /** What makes words with no date in them a request, instead of the bills list's command words. */
  signal?: RegExp;
  /** false where the page has no amount filter: a number is then left as not understood. */
  amounts?: boolean;
  /** false where the page has no date filter: a date is then left as not understood. */
  dates?: boolean;
  /** The kinds the page can take more than one of. */
  many?: string[];
  /** #onebx t9: the sentence follows a list already filtered, so a lone name narrows it. */
  follow?: boolean;
  /** The sentence began "only", "and" …: it is about the list, so what cannot be read is said, not searched. */
  led?: boolean;
};

export type Parsed =
  /** A plain name or number, to be searched directly. */
  | { sentence: false; term: string }
  | {
      sentence: true;
      from?: string;
      to?: string;
      min?: string;
      max?: string;
      /** One per kind at most, unless the kind is in `many`. */
      found: { kind: string; id: string }[];
      unread: string[];
    };

const BLANK = "\u0001";
const THAI = /[\u0E00-\u0E7F]/;

const MONTHS: [number, string[]][] = [
  [1, ["january", "jan", "มกราคม", "ม.ค."]],
  [2, ["february", "feb", "กุมภาพันธ์", "ก.พ."]],
  [3, ["march", "mar", "มีนาคม", "มี.ค."]],
  [4, ["april", "apr", "เมษายน", "เม.ย."]],
  [5, ["may", "พฤษภาคม", "พ.ค."]],
  [6, ["june", "jun", "มิถุนายน", "มิ.ย."]],
  [7, ["july", "jul", "กรกฎาคม", "ก.ค."]],
  [8, ["august", "aug", "สิงหาคม", "ส.ค."]],
  [9, ["september", "sept", "sep", "กันยายน", "ก.ย."]],
  [10, ["october", "oct", "ตุลาคม", "ต.ค."]],
  [11, ["november", "nov", "พฤศจิกายน", "พ.ย."]],
  [12, ["december", "dec", "ธันวาคม", "ธ.ค."]],
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MONTH = MONTHS.flatMap(([, n]) => n)
  .sort((a, b) => b.length - a.length)
  .map((n) => (/^[a-z]+$/.test(n) ? `${n}(?![a-z])\\.?` : esc(n)))
  .join("|");
const monthNo = (s: string) => MONTHS.find(([, names]) => names.some((n) => s === n || s === `${n}.`))![0];

/** A Buddhist year (2568) or a common one (2025), as a common one. */
const YEAR = "(?:25[5-8]\\d|20[1-3]\\d)";
const toCE = (y: number) => (y > 2400 ? y - 543 : y);

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const addMonths = (y: number, m: number, n: number): [number, number] => [Math.floor((y * 12 + m - 1 + n) / 12), ((((y * 12 + m - 1 + n) % 12) + 12) % 12) + 1];

/** A date, a month or a year as written; `y` is missing when the sentence gave none. `range` is already worked out ("last month"). */
type Point = { at: number; end: number; y?: number; m?: number; d?: number; range?: [string, string] };

function span(p: Point, y: number): [string, string] | null {
  if (p.range) return p.range;
  if (p.m === undefined) return [iso(y, 1, 1), iso(y, 12, 31)];
  if (p.d === undefined) return [iso(y, p.m, 1), iso(y, p.m, lastDay(y, p.m))];
  if (p.d < 1 || p.d > lastDay(y, p.m)) return null;
  return [iso(y, p.m, p.d), iso(y, p.m, p.d)];
}
/** With no year written: the latest one that has already begun. The chip shows the year it chose. */
function recentYear(p: Point, today: string): number {
  const y = Number(today.slice(0, 4));
  return p.y ?? (iso(y, p.m ?? 1, p.d ?? 1) > today ? y - 1 : y);
}

class Text {
  work: string;
  readonly original: string;
  constructor(original: string) {
    this.original = original;
    this.work = original.toLowerCase().replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50));
  }
  blank(at: number, end: number) {
    this.work = this.work.slice(0, at) + BLANK.repeat(end - at) + this.work.slice(end);
  }
  /** Calls `take` on each match; a match it accepts is used up. */
  each(source: string, take: (m: RegExpExecArray) => boolean | void) {
    const re = new RegExp(source, "gu");
    let m: RegExpExecArray | null;
    while ((m = re.exec(this.work))) if (take(m) !== false) this.blank(m.index, m.index + m[0].length);
  }
}

const NOT_WORD_BEFORE = "(?<![a-z0-9])";

function readDates(t: Text, today: string): Point[] {
  const points: Point[] = [];
  const add = (m: RegExpExecArray, p: Omit<Point, "at" | "end">) => void points.push({ at: m.index, end: m.index + m[0].length, ...p });
  const [ty, tm] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
  const whole = (m: RegExpExecArray, from: string, to: string) => add(m, { range: [from, to] });
  const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  const monthRange = (n: number): [string, string] => {
    const [y, m] = addMonths(ty, tm, n);
    return [iso(y, m, 1), iso(y, m, lastDay(y, m))];
  };

  const YPART = `(?:(?:\\s*,\\s*|\\s+|\\s*(?:พ\\.ศ\\.|ปี)\\s*)(${YEAR})(?!\\d|,\\d))?`;
  const year = (s?: string) => (s ? toCE(Number(s)) : undefined);
  t.each(`(?<!\\d)(${YEAR})-(\\d{1,2})-(\\d{1,2})(?!\\d)`, (m) => add(m, { y: toCE(+m[1]), m: +m[2], d: +m[3] }));
  // Day first, as written in Thailand.
  t.each(`(?<![\\d/])(\\d{1,2})/(\\d{1,2})/(${YEAR})(?![\\d/])`, (m) => (+m[2] > 12 ? false : add(m, { y: toCE(+m[3]), m: +m[2], d: +m[1] })));
  // A two-figure year (28/10/26), and the Buddhist one (28/10/69).
  t.each(`(?<![\\d/])(\\d{1,2})/(\\d{1,2})/(\\d{2})(?![\\d/])`, (m) => (+m[2] > 12 ? false : add(m, { y: +m[3] >= 50 ? toCE(2500 + +m[3]) : 2000 + +m[3], m: +m[2], d: +m[1] })));
  // "1 to 15 October": both days share the month that follows.
  t.each(`(?<![\\d,.])(\\d{1,2})\\s*(-|–|to|and|ถึง)\\s*(\\d{1,2})\\s*(?:of\\s+)?(${MONTH})${YPART}`, (m) => {
    const rest = { m: monthNo(m[4]), y: year(m[5]) };
    const first = m.index + m[1].length;
    points.push({ at: m.index, end: first, d: +m[1], ...rest });
    points.push({ at: m.index + m[0].indexOf(m[3], m[1].length), end: m.index + m[0].length, d: +m[3], ...rest });
    // The word between them stays, so the two are read as a range.
    t.blank(m.index, first);
    t.blank(points[points.length - 1].at, m.index + m[0].length);
    return false;
  });
  t.each(`(?<![\\d,.])(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${MONTH})${YPART}`, (m) => add(m, { d: +m[1], m: monthNo(m[2]), y: year(m[3]) }));
  t.each(`${NOT_WORD_BEFORE}(${MONTH})\\s*(\\d{1,2})(?:st|nd|rd|th)?(?!\\d|,\\d)${YPART}`, (m) => add(m, { m: monthNo(m[1]), d: +m[2], y: year(m[3]) }));

  t.each(`${NOT_WORD_BEFORE}(?:today)(?![a-z])|วันนี้`, (m) => whole(m, today, today));
  t.each(`${NOT_WORD_BEFORE}yesterday(?![a-z])|เมื่อวาน(?:นี้)?`, (m) => whole(m, addDays(today, -1), addDays(today, -1)));
  const PAST = "(?:ที่แล้ว|ที่ผ่านมา|ก่อน(?!\\s*\\d))";
  t.each(`${NOT_WORD_BEFORE}(?:last|past)\\s+(\\d{1,3})\\s+(day|week|month)s?|(\\d{1,3})\\s*(วัน|สัปดาห์|อาทิตย์|เดือน)\\s*(?:${PAST}|ล่าสุด)`, (m) => {
    const n = +(m[1] ?? m[3]);
    const unit = m[2] ?? m[4];
    if (unit === "month" || unit === "เดือน") {
      const [y, mo] = addMonths(ty, tm, -n);
      return whole(m, addDays(iso(y, mo, Math.min(+today.slice(8), lastDay(y, mo))), 1), today);
    }
    return whole(m, addDays(today, 1 - n * (unit === "day" || unit === "วัน" ? 1 : 7)), today);
  });
  t.each(`${NOT_WORD_BEFORE}this\\s+week|(?:สัปดาห์|อาทิตย์)นี้`, (m) => whole(m, monday, addDays(monday, 6)));
  t.each(`${NOT_WORD_BEFORE}last\\s+week|(?:สัปดาห์|อาทิตย์)${PAST}`, (m) => whole(m, addDays(monday, -7), addDays(monday, -1)));
  t.each(`${NOT_WORD_BEFORE}this\\s+month|เดือนนี้`, (m) => whole(m, ...monthRange(0)));
  t.each(`${NOT_WORD_BEFORE}last\\s+month|เดือน${PAST}`, (m) => whole(m, ...monthRange(-1)));
  t.each(`${NOT_WORD_BEFORE}this\\s+year|ปีนี้`, (m) => whole(m, iso(ty, 1, 1), iso(ty, 12, 31)));
  t.each(`${NOT_WORD_BEFORE}last\\s+year|ปี${PAST}`, (m) => whole(m, iso(ty - 1, 1, 1), iso(ty - 1, 12, 31)));

  t.each(`(?:${NOT_WORD_BEFORE}last\\s+)?(?:${NOT_WORD_BEFORE}|(?<=[\\u0E00-\\u0E7F]))(${MONTH})${YPART}`, (m) => add(m, { m: monthNo(m[1]), y: year(m[2]) }));
  return points;
}

const NUM = "(?:฿\\s*)?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)(k(?![a-z]))?(?:\\s*(?:บาท|baht|thb|฿))?";
const num = (digits: string, k?: string) => Number(digits.replace(/,/g, "")) * (k ? 1000 : 1);
const NOT_A_COUNT = "(?!\\s*(?:days?|weeks?|months?|years?|วัน|สัปดาห์|อาทิตย์|เดือน|ปี))(?![\\d/]|,\\d)";
const money = (n: number) => String(Math.round(n * 100) / 100);

function readAmounts(t: Text) {
  const out: { min?: string; max?: string; at: number }[] = [];
  const add = (m: RegExpExecArray, a: { min?: number; max?: number }) => void out.push({ at: m.index, min: a.min === undefined ? undefined : money(a.min), max: a.max === undefined ? undefined : money(a.max) });
  const isYear = (s: string) => new RegExp(`^${YEAR}$`).test(s);
  t.each(`(?:${NOT_WORD_BEFORE}(?:between|from)|ระหว่าง|ตั้งแต่)\\s*${NUM}\\s*(?:and|to|-|–|ถึง|กับ|และ)\\s*${NUM}${NOT_A_COUNT}`, (m) => {
    if (isYear(m[1]) && isYear(m[3]) && !/บาท|baht|thb|฿/.test(m[0])) return false;
    const [a, b] = [num(m[1], m[2]), num(m[3], m[4])];
    add(m, { min: Math.min(a, b), max: Math.max(a, b) });
  });
  const before = (words: string, make: (n: number) => { min?: number; max?: number }) =>
    t.each(`(?:${words})\\s*${NUM}(?:\\s*ขึ้นไป)?${NOT_A_COUNT}`, (m) => add(m, make(num(m[1], m[2]))));
  // The "not" forms first, so "ไม่เกิน" is never read as "เกิน".
  before(`ไม่ต่ำกว่า|ไม่น้อยกว่า|อย่างน้อย|${NOT_WORD_BEFORE}(?:at least|no less than|not less than|min(?:imum)?)|>=`, (n) => ({ min: n }));
  before(`ไม่เกิน|${NOT_WORD_BEFORE}(?:at most|no more than|not more than|not over|up to|max(?:imum)?)|<=`, (n) => ({ max: n }));
  before(`มากกว่า|เกินกว่า|เกิน|สูงกว่า|${NOT_WORD_BEFORE}(?:over|above|more than|greater than)|>`, (n) => ({ min: n + 0.01 }));
  before(`น้อยกว่า|ต่ำกว่า|${NOT_WORD_BEFORE}(?:under|below|less than)|<`, (n) => ({ max: n - 0.01 }));
  t.each(`(?<![\\d,.])${NUM}\\s*(?:or more|and over|and above|ขึ้นไป)`, (m) => add(m, { min: num(m[1], m[2]) }));
  return out;
}

const NEGATION = `(?:${NOT_WORD_BEFORE}(?:not|except|excluding|without|but not|other than)(?![a-z])|ไม่รวม|ไม่ใช่|ยกเว้น|นอกจาก|ไม่เอา)`;
const FILLER = new Set(
  "show me all of the a an bills bill invoices invoice receipts receipt for from by at on in during with to and please baht thb paid spent we our did i expenses costs cost list find see search give get that were was are is dated between there any every only just".split(" "),
);
const THAI_FILLER = ["ค้นหา", "แสดง", "ใบแจ้งหนี้", "ใบเสร็จ", "ทั้งหมด", "รายการ", "สำหรับ", "ระหว่าง", "วันที่", "หน่อย", "ด้วย", "เดือน", "บิล", "ของ", "จาก", "ดู", "หา", "ขอ", "ให้", "ที่", "ใน", "ค่า", "บาท", "ครับ", "ค่ะ", "คะ", "ฉัน", "ผม", "มี", "ปี", "เมื่อ", "และ", "กับ"];
const SIGNAL = new RegExp(`${NOT_WORD_BEFORE}(?:show|find|list|search|bills?|invoices?|receipts?|between|since|before|after|over|under)(?![a-z])|แสดง|ค้นหา|ขอดู|บิล|ใบเสร็จ`);

/** The words a bare invoice number may follow ("invoice no. INV-12"), leaving the number to be searched as it is. */
const NUMBER_ONLY = /^(?:(?:show|find|search)\s+)?(?:(?:invoice|bill|receipt|ใบแจ้งหนี้|บิล)\s*)?(?:(?:number|no\.?|#|เลขที่)\s*)?([a-z0-9\-/_]*\d[a-z0-9\-/_]*)$/i;

/** A name as people type it: with and without the company words around it. */
function variants(name: string): string[] {
  const full = name.toLowerCase().trim();
  const short = full
    .replace(/(?:co\.?,?\s*ltd\.?|company limited|limited|ltd\.?)\s*$/, "")
    .replace(/^(?:บริษัท|ห้างหุ้นส่วนจำกัด|ร้าน)\s*/, "")
    .replace(/\s*(?:จำกัด)(?:\s*\(มหาชน\))?$/, "")
    .replace(/[,\s]+$/, "")
    .trim();
  return [...new Set([full, short])].filter((v) => v.length >= 2);
}

/** "middle zone", "zone middle", "โซนกลาง": each run of the name's own words beside each head word. */
function partPhrases(name: string, heads: string[]): string[] {
  let rest = name.toLowerCase();
  for (const head of heads) rest = THAI.test(head) ? rest.split(head).join(" ") : rest.replace(new RegExp(`(?<![a-z])${esc(head)}(?![a-z])`, "g"), " ");
  const words = rest.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  const runs = words.flatMap((_, i) => words.slice(i).map((__, n) => words.slice(i, i + n + 1).join(" ")));
  // The whole name without its punctuation ("front zone white"), so the colour still picks one of two front zones.
  const bare = name.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).join(" ");
  return [bare].concat(runs.flatMap((run) => heads.flatMap((head) => (THAI.test(head) ? [`${head}${run}`, `${head} ${run}`] : [`${run} ${head}`, `${head} ${run}`]))));
}

export function parseSentence(input: string, { today, named, filler, thaiFiller = THAI_FILLER, signal = SIGNAL, amounts: withAmounts = true, dates: withDates = true, many = [], follow = false, led = false }: ReadOptions): Parsed {
  const skip = filler ? new Set(filler) : FILLER;
  const pageWords = new Set(named.filter((n) => n.word).flatMap((n) => n.names.flatMap(variants)));
  const text = input.replace(/\s+/g, " ").trim();
  const lower = text.toLowerCase();
  const direct = (term = text): Parsed => ({ sentence: false, term });
  const number = NUMBER_ONLY.exec(text);
  if (number && !new RegExp(`^${YEAR}$`).test(number[1])) return direct(number[1]);
  const names = new Map<string, Set<string>>();
  for (const n of named) for (const name of n.names) for (const v of variants(name)) names.set(v, (names.get(v) ?? new Set()).add(`${n.kind}:${n.id}`));
  // Parts of place names, never over a full name.
  const full = new Set(names.keys());
  for (const n of named)
    for (const phrase of n.part ? n.names.flatMap((name) => partPhrases(name, n.part!)) : []) {
      if (full.has(phrase)) continue;
      names.set(phrase, (names.get(phrase) ?? new Set()).add(`${n.kind}:${n.id}`));
      if (n.word) pageWords.add(phrase);
    }
  // Rule 5: one word, or exactly a name, is searched as it stands.
  if (!text || (!follow && !pageWords.has(lower) && (names.has(lower) || (!THAI.test(text) && !text.includes(" "))))) return direct();

  const t = new Text(text);
  const hits: { at: number; end: number; keys: Set<string> }[] = [];
  const readNames = (which: (name: string) => boolean) => {
    for (const name of [...names.keys()].filter(which).sort((a, b) => b.length - a.length)) {
      const source = THAI.test(name) ? esc(name) : `${NOT_WORD_BEFORE}${esc(name)}(?:'s|’s|s)?(?![a-z0-9])`;
      t.each(source, (m) => void hits.push({ at: m.index, end: m.index + m[0].length, keys: names.get(name)! }));
    }
  };
  // A name holding a number ("7-Eleven") is taken before the numbers are read.
  readNames((n) => /\d/.test(n));
  const points = withDates ? readDates(t, today) : [];
  const amounts = withAmounts ? readAmounts(t) : [];
  if (withDates) t.each(`(?<![\\d,.])(?:(?:${NOT_WORD_BEFORE}(?:in\\s+)?year|ปี|พ\\.ศ\\.)\\s*)?(${YEAR})(?![\\d/]|,\\d|\\s*(?:บาท|baht|thb|฿))`, (m) => void points.push({ at: m.index, end: m.index + m[0].length, y: toCE(+m[1]) }));
  readNames((n) => !/\d/.test(n));

  const unread: { at: number; text: string }[] = [];
  const refuse = (at: number, end: number) => unread.push({ at, text: text.slice(at, end).trim() });
  /** Where a "not …" before this position starts, or -1. What follows a "not" is never applied. */
  const negatedAt = (at: number) => {
    const m = new RegExp(`${NEGATION}[\\s\u0001]*(?:(?:in|for|from|the|ค่า|ของ|จาก)\\s*)*$`, "u").exec(t.work.slice(0, at));
    return m ? m.index : -1;
  };
  const refused: [number, number][] = [];
  const isNegated = (at: number, end: number) => {
    const from = negatedAt(at);
    if (from < 0) return false;
    refused.push([from, end]);
    return true;
  };

  const found: { kind: string; id: string }[] = [];
  for (const h of hits.sort((a, b) => a.at - b.at)) {
    if (isNegated(h.at, h.end)) continue;
    const keys = [...h.keys].map((key) => key.split(":") as [string, string]);
    const [first, firstId] = keys[0];
    const several = many.includes(first) && keys.every(([kind]) => kind === first);
    // Two things by one name, or a second one of a kind the list can only take once.
    if (!several && (keys.length > 1 || found.some((f) => f.kind === first && f.id !== firstId))) refuse(h.at, h.end);
    else for (const [kind, id] of keys) if (!found.some((f) => f.kind === kind && f.id === id)) found.push({ kind, id });
  }

  let from: string | undefined;
  let to: string | undefined;
  let dated = false;
  points.sort((a, b) => a.at - b.at);
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const next = points[i + 1];
    const lead = /(?:(?<![a-z])(between|from|since|starting|after|before|until|till|up to|to|in|on|during)|(ตั้งแต่|ระหว่าง|หลังจาก|หลัง|ก่อน|จนถึง|ถึง|ใน|เมื่อ))(?:[\s\u0001]|the|วันที่|เดือน)*$/u.exec(t.work.slice(0, a.at));
    const gap = next && t.work.slice(a.end, next.at);
    const paired = !!next && /^[\s\u0001]*(?:and|to|until|till|through|-|–|ถึง|จนถึง|กับ|และ)[\s\u0001]*(?:(?:the|วันที่|เดือน)[\s\u0001]*)?$/u.test(gap!);
    const b = paired ? next : undefined;
    const end = (b ?? a).end;
    const start = lead ? lead.index : a.at;
    if (b) i++;
    if (isNegated(start, end)) continue;
    const word = lead?.[1] ?? lead?.[2] ?? "";
    let range: [string | undefined, string | undefined] | null = null;
    if (b) {
      // The second year follows the first: "1 December to 15 January" runs over the new year.
      const ay = a.y ?? (b.y !== undefined && a.m !== undefined && b.m !== undefined ? (a.m * 100 + (a.d ?? 0) > b.m * 100 + (b.d ?? 0) ? b.y - 1 : b.y) : recentYear(a, today));
      const first = span(a, ay);
      let second = span(b, b.y ?? ay);
      if (first && second && second[1] < first[0] && b.y === undefined) second = span(b, ay + 1);
      if (first && second && first[0] <= second[1]) range = [first[0], second[1]];
    } else {
      const s = span(a, recentYear(a, today));
      if (s) {
        // "from last month" is that month; "since last month" runs on to today.
        if (word === "from" && a.range) range = s;
        else if (["since", "from", "starting", "ตั้งแต่"].includes(word)) range = [s[0], undefined];
        else if (["after", "หลัง", "หลังจาก"].includes(word)) range = [addDays(s[1], 1), undefined];
        else if (["before", "ก่อน"].includes(word)) range = [undefined, addDays(s[0], -1)];
        else if (["until", "till", "up to", "to", "ถึง", "จนถึง"].includes(word)) range = [undefined, s[1]];
        else range = s;
      }
    }
    if (!range) {
      refuse(start, end);
      t.blank(start, end);
      continue;
    }
    // "from 1 May … until 1 June" is one range; a second start or end is one the list cannot take.
    if (dated && ((range[0] && from) || (range[1] && to))) refuse(start, end);
    else {
      from ??= range[0];
      to ??= range[1];
      dated = true;
    }
    t.blank(start, end);
  }

  let min: string | undefined;
  let max: string | undefined;
  for (const a of amounts.sort((x, y) => x.at - y.at)) {
    const end = a.at + /^\u0001*/.exec(t.work.slice(a.at))![0].length;
    if (isNegated(a.at, end)) continue;
    if ((a.min && min) || (a.max && max)) refuse(a.at, end);
    else {
      min ??= a.min;
      max ??= a.max;
    }
  }

  for (const [at, end] of refused) {
    refuse(at, end);
    t.blank(at, end);
  }

  // Whatever is left and is not a filler word was not understood.
  const rest = t.work.replace(/[?!.,;:"“”()]+(?![\d])/g, (s) => " ".repeat(s.length));
  const words = [...rest.matchAll(/[^\s\u0001]+/gu)];
  let open: { at: number; end: number } | null = null;
  const close = () => {
    if (open) refuse(open.at, open.end);
    open = null;
  };
  for (const w of words) {
    let word = w[0];
    if (THAI.test(word)) for (const f of thaiFiller) word = word.split(f).join("");
    if (!word || skip.has(word) || /^[-–]$/.test(word)) {
      close();
      continue;
    }
    const at = w.index + (THAI.test(w[0]) ? Math.max(0, w[0].indexOf(word)) : 0);
    const end = THAI.test(w[0]) && w[0].includes(word) ? at + word.length : w.index + w[0].length;
    if (open && /^ *$/.test(t.work.slice(open.end, at))) open.end = end;
    else {
      close();
      open = { at, end };
    }
  }
  close();

  const understood = found.length > 0 || dated || min !== undefined || max !== undefined;
  const asks = signal.test(lower) || dated || min !== undefined || max !== undefined;
  const result: Parsed = { sentence: true, from, to, min, max, found, unread: unread.sort((a, b) => a.at - b.at).map((u) => u.text).filter(Boolean) };
  // A follow-up: something read with nothing left over, or plainly about the list. Anything else is a name, as before.
  if (follow) return led || asks || (understood && !unread.length) ? result : direct();
  // With nothing that asks a question, it is words to look for, as before.
  if (!signal.test(lower) && !dated && min === undefined && max === undefined) return direct();
  if (!understood && !unread.length && !signal.test(lower)) return direct();
  return result;
}
