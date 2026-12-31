/**
 * #updct t5: what the words typed with some files say, without AI: the animals named, a date, a clinic or supplier, an amount.
 * Pure. Nothing here guesses: two animals or two clinics that fit are all returned, and the person picks.
 */
import { parseSentence } from "./sentence.ts";

export type Words = {
  date?: string;
  amount?: string;
  /** Every animal the words could mean; one is an answer, more is a question. */
  animals: string[];
  suppliers: string[];
};

export type Name = { id: string; names: (string | null | undefined)[] };

const THAI = /[\u0E00-\u0E7F]/;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tidy = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** Words that say what kind of place it is, so "Siri Hospital" finds "Siri Animal Hospital". */
const PLACE = ["animal hospital", "veterinary clinic", "vet clinic", "pet hospital", "hospital", "clinic", "โรงพยาบาลสัตว์", "คลินิกสัตว์แพทย์", "คลินิกรักษาสัตว์", "คลินิก", "รพ.สัตว์", "รพส."];

const find = (phrase: string) => new RegExp(THAI.test(phrase) ? esc(phrase) : `(?<![a-z0-9])${esc(phrase)}(?![a-z0-9])`, "g");

/** Longest name first, each stretch of the words used once. Returns the ids matched and the words with those names blanked. */
function match(text: string, phrases: Map<string, Set<string>>): { ids: string[]; rest: string } {
  let rest = text;
  const ids = new Set<string>();
  for (const phrase of [...phrases.keys()].sort((a, b) => b.length - a.length)) {
    rest = rest.replace(find(phrase), (hit) => {
      for (const id of phrases.get(phrase)!) ids.add(id);
      return "\u0001".repeat(hit.length);
    });
  }
  return { ids: [...ids], rest };
}

function phrasesFor(list: Name[], extra: (name: string) => string[] = () => []): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const item of list)
    for (const raw of item.names) {
      if (!raw) continue;
      const name = tidy(raw);
      for (const phrase of [name, ...extra(name)]) if (phrase.length >= 2) out.set(phrase, (out.get(phrase) ?? new Set()).add(item.id));
    }
  return out;
}

/** The name without its company words, and its own part beside any word for the same kind of place. */
function supplierForms(name: string): string[] {
  const short = name
    .replace(/(?:co\.?,?\s*ltd\.?|company limited|limited|ltd\.?)\s*$/, "")
    .replace(/^(?:บริษัท|ห้างหุ้นส่วนจำกัด|ร้าน)\s*/, "")
    .replace(/\s*จำกัด(?:\s*\(มหาชน\))?$/, "")
    .replace(/[,\s]+$/, "");
  const head = PLACE.find((p) => short.includes(p));
  if (!head) return [short];
  const core = tidy(short.replace(head, " "));
  if (core.length < 3) return [short];
  return [short, ...PLACE.flatMap((p) => (THAI.test(p) ? [`${p}${core}`, `${p} ${core}`] : [`${core} ${p}`]))];
}

const NUMBER = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)";
const UNIT = "(?:บาท|baht|thb|฿)";
// A bare number is never an amount ("Chao Guay 2"): it needs a currency, a lead word, thousands commas or satang.
const AMOUNTS = [
  `(?:฿|thb)\\s*${NUMBER}`,
  `(?<![\\d,./])${NUMBER}\\s*${UNIT}`,
  `(?:(?<![a-z])(?:amount|total|cost|paid)|ราคา|ยอด(?:เงิน|รวม)?|จ่าย|รวม)\\s*(?:is\\s+|of\\s+|:\\s*)?${NUMBER}(?![\\d/])`,
  `(?<![\\d,./])(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+\\.\\d{2})(?![\\d/]|,\\d|\\.\\d)`,
];

export function readUploadWords(input: string, { today, animals, suppliers }: { today: string; animals: Name[]; suppliers: Name[] }): Words {
  const text = tidy(input).replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50));
  if (!text) return { animals: [], suppliers: [] };
  const who = match(text, phrasesFor(animals));
  const where = match(who.rest, phrasesFor(suppliers, supplierForms));
  // "on" in front: a date on its own would otherwise be taken for an invoice number.
  const dated = parseSentence(`on ${where.rest.replace(/\u0001+/g, " ")}`, { today, named: [], amounts: false, follow: true });
  const date = dated.sentence && dated.from && dated.from === dated.to ? dated.from : undefined;

  const found = new Set<string>();
  let rest = where.rest;
  for (const source of AMOUNTS)
    rest = rest.replace(new RegExp(source, "g"), (_hit: string, digits: string) => {
      found.add(String(Number(digits.replace(/,/g, ""))));
      return "\u0001".repeat(_hit.length);
    });
  // Two different amounts is a question for the person, not for us.
  return { date, amount: found.size === 1 ? [...found][0] : undefined, animals: who.ids, suppliers: where.ids };
}
