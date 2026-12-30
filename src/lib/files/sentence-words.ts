import { parseSentence, type Named, type Parsed } from "../search/sentence.ts";

/**
 * #fchat t3: the Files page's words for the shared sentence reader, in English and Thai. Pure. Zones and animals are not
 * here: the caller supplies the names the asker can read (src/app/management/files/ask.ts). The answer is only ever a
 * filter; it cannot name or fetch a file.
 */
const word = (kind: string, id: string, ...names: string[]): Named => ({ kind, id, names, word: true });

const WORDS: Named[] = [
  word("type", "resident", "resident", "animal", "สัตว์"),
  word("type", "project", "project", "โครงการ"),
  word("type", "maintenance", "maintenance", "งานซ่อมบำรุง", "ซ่อมบำรุง", "งานซ่อม"),
  word("type", "blood_test", "blood test", "blood work", "ตรวจเลือด", "ผลเลือด"),
  word("type", "procedure", "procedure", "หัตถการ"),
  word("type", "clinic_visit", "clinic visit", "vet visit", "การพบสัตวแพทย์", "พบสัตวแพทย์"),
  word("type", "event", "event", "กิจกรรม"),
  word("type", "community_outing", "outreach visit", "outreach", "ลงพื้นที่"),
  word("type", "donation_receipt", "donation receipt", "ใบเสร็จรับเงินบริจาค", "ใบเสร็จบริจาค"),
  word("type", "utility_bill", "utility bill", "บิลสาธารณูปโภค"),
  word("type", "general_bill", "general bill", "บิลทั่วไป"),
  word("type", "maintenance_bill", "maintenance bill", "บิลซ่อมบำรุง"),
  word("type", "stock_delivery", "delivery", "deliveries", "การส่งของ"),
  word("category", "Medical", "medical", "ทางการแพทย์", "การแพทย์"),
  word("category", "Foster", "foster", "บ้านอุปถัมภ์", "อุปถัมภ์"),
  word("category", "Adoption", "adoption", "รับเลี้ยง"),
  word("category", "Shelter", "shelter", "ศูนย์พักพิง"),
  word("profile", "1", "profile picture", "profile photo", "profile image", "รูปโปรไฟล์", "รูปประจำตัว"),
  word("area", "bills", "bill", "ใบแจ้งหนี้", "บิล"),
];

const FILLER = "show me all of the a an files file photos photo pictures picture images image documents document for from by at on in during with to and please list find see search give get that were was are is dated between there any every only just taken uploaded".split(" ");
const THAI_FILLER = ["ค้นหา", "แสดง", "ทั้งหมด", "รายการ", "ไฟล์", "รูปภาพ", "รูปถ่าย", "รูป", "เอกสาร", "ภาพ", "สำหรับ", "ระหว่าง", "วันที่", "หน่อย", "ด้วย", "เดือน", "ของ", "จาก", "ดู", "หา", "ขอ", "ให้", "ที่", "ใน", "ครับ", "ค่ะ", "คะ", "ฉัน", "ผม", "มี", "ปี", "เมื่อ", "และ", "กับ"];
const SIGNAL = /(?<![a-z0-9])(?:show|find|list|search|files?|photos?|pictures?|images?|documents?|profile)(?![a-z])|แสดง|ค้นหา|ขอดู|รูป|ไฟล์|เอกสาร|ภาพ/;

export function readFilesWords(text: string, { today, named }: { today: string; named: Named[] }): Parsed {
  return parseSentence(text, { today, named: [...WORDS, ...named], filler: FILLER, thaiFiller: THAI_FILLER, signal: SIGNAL, amounts: false });
}

/** What was read, as the Files page's own address filters. */
export function filterParams(read: Parsed & { sentence: true }): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of read.found) out[f.kind] = f.id;
  if (read.from) out.from = read.from;
  if (read.to) out.to = read.to;
  return out;
}
