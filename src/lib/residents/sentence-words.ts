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
];

const FILLER = "show me all of the a an residents resident animals animal in at on from who which that are is be list find search see give get please and or with there every any only just have has zone zones enclosure enclosures".split(" ");
const THAI_FILLER = ["ค้นหา", "แสดง", "ทั้งหมด", "รายการ", "สัตว์", "สำหรับ", "หน่อย", "ด้วย", "ของ", "จาก", "ดู", "หา", "ขอ", "ให้", "ที่", "ใน", "โซน", "กรง", "คอก", "ครับ", "ค่ะ", "คะ", "ฉัน", "ผม", "อยู่", "มี", "ตัว", "และ", "กับ"];
const SIGNAL = /(?<![a-z0-9])(?:show|find|list|search|who|which|residents?|animals?|zones?|enclosures?|microchips?|unchipped|unallocated|adopted|fostered|hospitali[sz]ed|deceased)(?![a-z])|แสดง|ค้นหา|ขอดู|โซน|คอก|กรง|ชิป|สัตว์/;

export function readResidentsWords(text: string, { today, named }: { today: string; named: Named[] }): Parsed {
  return parseSentence(text, { today, named: [...WORDS, ...named], filler: FILLER, thaiFiller: THAI_FILLER, signal: SIGNAL, amounts: false, dates: false, many: ["zone"] });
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
