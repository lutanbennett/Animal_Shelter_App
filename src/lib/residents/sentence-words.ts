import { parseSentence, type Named, type Parsed } from "../search/sentence.ts";

/**
 * #onebx t4: the Residents list's words for the shared sentence reader, in English and Thai. Pure. Zones and enclosures
 * are not here: the caller supplies the names the asker can read (src/app/residents/ask.ts).
 */
const word = (kind: string, id: string, ...names: string[]): Named => ({ kind, id, names, word: true });

const WORDS: Named[] = [
  word("status", "adopted", "adopted", "มีผู้รับเลี้ยงแล้ว", "ถูกรับเลี้ยง", "รับเลี้ยงแล้ว"),
  word("status", "fostered", "fostered", "in foster", "อุปถัมภ์ชั่วคราว", "อุปถัมภ์"),
  word("status", "hospitalised", "hospitalised", "hospitalized", "in hospital", "in the hospital", "เข้ารับการรักษา", "อยู่โรงพยาบาล", "โรงพยาบาล"),
  word("status", "deceased", "deceased", "dead", "died", "have died", "เสียชีวิตแล้ว", "เสียชีวิต", "ตายแล้ว"),
  word("all", "1", "including deceased", "including the deceased", "and deceased", "รวมที่เสียชีวิตแล้ว", "รวมที่เสียชีวิต"),
  word("nochip", "1", "no microchip", "no microchips", "without microchip", "without a microchip", "without microchips", "no chip", "without a chip", "not chipped", "not microchipped", "unchipped", "ไม่มีไมโครชิป", "ไม่มีชิป", "ยังไม่มีไมโครชิป", "ยังไม่มีชิป", "ยังไม่ฝังชิป", "ยังไม่ฝังไมโครชิป"),
  word("unallocated", "1", "unallocated", "no enclosure", "without an enclosure", "ยังไม่ระบุกรง", "ไม่มีกรง"),
  word("zone", "offsite", "off-site", "off site", "offsite", "ภายนอกศูนย์"),
  // #onebx t8: the records attached to each animal.
  word("record", "vax", "vaccination", "vaccine", "vaccinated", "immunisation", "immunization", "shot", "jab", "booster", "ฉีดวัคซีน", "วัคซีน"),
  word("record", "blood", "blood test", "blood tests", "blood work", "bloodwork", "ตรวจเลือด"),
  word("record", "meds", "medication", "medicine", "meds", "on medication", "กินยา", "ใช้ยา", "ได้รับยา"),
  word("record", "weight", "weight", "weighed", "weighing", "weigh", "ชั่งน้ำหนัก", "น้ำหนัก"),
  word("record", "visit", "clinic visit", "vet visit", "clinic", "vet", "seen by a vet", "seen by the vet", "visited the vet", "visited a vet", "visited the clinic", "พบสัตวแพทย์", "หาหมอ", "ไปคลินิก"),
];

/** What is asked of a record. Not page words, so one of them alone is still a name search; used only beside a record. */
const modifier = (id: string, ...names: string[]): Named => ({ kind: "when", id, names });
const MODIFIERS: Named[] = [
  modifier("due", "due", "due or overdue", "overdue or due", "need", "needs", "needing", "ครบกำหนด", "ถึงกำหนด", "ต้องฉีด"),
  modifier("overdue", "overdue", "past due", "late", "เลยกำหนด", "เกินกำหนด"),
  modifier("none", "no", "without", "never", "never had", "not had", "ไม่เคย", "ยังไม่ได้", "ไม่ได้"),
];

const FILLER = "for had been seen by test tests check show me all of the a an residents resident animals animal in at on from who which that are is be list find search see give get please and or with there every any only just have has zone zones enclosure enclosures".split(" ");
const THAI_FILLER = ["ค้นหา", "แสดง", "ทั้งหมด", "รายการ", "สัตว์", "สำหรับ", "หน่อย", "ด้วย", "ของ", "จาก", "ดู", "หา", "ขอ", "ให้", "ที่", "ใน", "โซน", "กรง", "คอก", "ครับ", "ค่ะ", "คะ", "ฉัน", "ผม", "อยู่", "มี", "ตัว", "และ", "กับ", "ภายใน"];
const SIGNAL = /(?<![a-z0-9])(?:show|find|list|search|who|which|residents?|animals?|zones?|enclosures?|microchips?|unchipped|unallocated|adopted|fostered|hospitali[sz]ed|deceased|vaccin\w*|immuni[sz]\w*|shots?|jabs?|boosters?|blood|medications?|medicines?|meds|weigh\w*|vets?|clinic|due|overdue)(?![a-z])|แสดง|ค้นหา|ขอดู|โซน|คอก|กรง|ชิป|สัตว์|วัคซีน|เลือด|กินยา|ใช้ยา|น้ำหนัก|หมอ|สัตวแพทย์|คลินิก/;

const KG = "(\\d+(?:\\.\\d+)?)";
const UNIT = "\\s*(?:kgs?(?![a-z])|kilos?(?![a-z])|กิโลกรัม|กิโล|กก\\.?)";
/** Weight limits, taken out of the sentence before it is read: "over 20 kg", "between 10 and 20 kg", "หนักเกิน 20 กิโล". */
const KG_FORMS: [string, string][] = [
  ["bt", `(?:(?:between|from|ระหว่าง)\\s*)?${KG}\\s*(?:and|to|-|–|ถึง|กับ)\\s*${KG}${UNIT}`],
  ["ge", `(?:at least|ไม่ต่ำกว่า|อย่างน้อย)\\s*${KG}${UNIT}`],
  ["le", `(?:at most|no more than|up to|ไม่เกิน)\\s*${KG}${UNIT}`],
  ["gt", `(?:over|above|more than|heavier than|หนักกว่า|มากกว่า|เกิน)\\s*${KG}${UNIT}`],
  ["lt", `(?:under|below|less than|lighter than|เบากว่า|น้อยกว่า|ต่ำกว่า)\\s*${KG}${UNIT}`],
];

function takeKg(text: string): { text: string; kg?: string } {
  for (const [op, source] of KG_FORMS) {
    const m = new RegExp(source, "iu").exec(text);
    if (!m) continue;
    return { text: `${text.slice(0, m.index)} weighed ${text.slice(m.index + m[0].length)}`, kg: [op, ...m.slice(1)].join(":") };
  }
  return { text };
}

export type ResidentsRead = Parsed & { kg?: string };

export function readResidentsWords(input: string, { today, named, follow, led }: { today: string; named: Named[]; follow?: boolean; led?: boolean }): ResidentsRead {
  // "not weighed", "not seen by a vet": what follows a "not" is refused by the reader, so it is said as "never".
  const { text, kg } = takeKg(input.replace(/(?<![a-z])not\s+(?:been\s+)?(?=weighed|seen|visited|vaccinated)/gi, "never "));
  const all = [...WORDS, ...MODIFIERS, ...named];
  const read = (names: Named[], dates: boolean) =>
    parseSentence(text, { today, named: names, filler: FILLER, thaiFiller: THAI_FILLER, signal: SIGNAL, amounts: false, dates, many: ["zone"], follow, led });
  let got = read(all, true);
  if (!got.sentence) return got;
  const records = new Set(got.found.flatMap((f) => (f.kind === "record" ? [f.id] : f.kind === "med" ? ["meds"] : f.kind === "vaxtype" ? ["vax"] : [])));
  // A date belongs to a weighing or a visit, "due" to a vaccine or blood test; with neither, it is said as not used.
  const dated = records.has("weight") || records.has("visit");
  const dueable = records.has("vax") || records.has("blood");
  const names = all.filter((n) => n.kind !== "when" || (records.size > 0 && (n.id === "none" || dueable)));
  if ((!dated && (got.from || got.to)) || names.length !== all.length) got = read(names, dated);
  return got.sentence ? { ...got, kg: records.has("weight") ? kg : undefined } : got;
}

/**
 * The record filters as the address carries them: vax `due|overdue|none` (`:typeId`), blood the same, meds `on|none`
 * (`:medicationId`), kg `op:n[:n]`, weighed and visit `yes|none:from:to`. Read back by record-filters.ts.
 */
export const RECORD_PARAMS = ["vax", "blood", "meds", "kg", "weighed", "visit"] as const;
export type RecordParams = Partial<Record<(typeof RECORD_PARAMS)[number], string>>;

export function recordParams(read: ResidentsRead & { sentence: true }): RecordParams {
  const of = (kind: string) => read.found.filter((f) => f.kind === kind).map((f) => f.id);
  const records = new Set(of("record"));
  const [vaxtype] = of("vaxtype");
  const [med] = of("med");
  const [when] = of("when");
  const due = when ?? "due";
  const range = `${when === "none" ? "none" : "yes"}:${read.from ?? ""}:${read.to ?? ""}`;
  const out: RecordParams = {};
  if (vaxtype || records.has("vax")) out.vax = vaxtype ? `${due}:${vaxtype}` : due;
  if (records.has("blood")) out.blood = due;
  if (med || records.has("meds")) out.meds = `${when === "none" ? "none" : "on"}${med ? `:${med}` : ""}`;
  if (read.kg) out.kg = read.kg;
  else if (records.has("weight")) out.weighed = range;
  if (records.has("visit")) out.visit = range;
  return out;
}

export type ResidentsFilters = { zones: string[]; enclosure: string; status: string; unallocated: boolean; all: boolean; noChip: boolean };

/**
 * What was read, as the list's own filters. The list takes no status beside a place, and no enclosure outside its zones
 * (list-view.ts drops them silently), so what would be dropped is returned in `clash`, to be said instead.
 */
export function residentsFilters(read: Parsed & { sentence: true }, zoneOfEnclosure: Map<string, string>): ResidentsFilters & { clash: { kind: string; id: string }[] } {
  const of = (kind: string) => read.found.filter((f) => f.kind === kind).map((f) => f.id);
  const clash: { kind: string; id: string }[] = [];
  const zones = of("zone");
  const unallocated = of("unallocated").length > 0;
  let [enclosure = ""] = of("enclosure");
  if (enclosure && (zones.length ? !zones.includes(zoneOfEnclosure.get(enclosure) ?? "") : unallocated)) {
    clash.push({ kind: "enclosure", id: enclosure });
    enclosure = "";
  }
  let [status = ""] = of("status");
  if (status && (zones.length || unallocated || enclosure)) {
    clash.push({ kind: "status", id: status });
    status = "";
  }
  return { zones, enclosure, status, unallocated, all: of("all").length > 0, noChip: of("nochip").length > 0, clash };
}
