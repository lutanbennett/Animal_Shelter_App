/** #onebx t9: the next sentence narrows or changes the list being looked at. Pure, shared by Residents and All bills. */

const START_AGAIN = /^(?:(?:please\s+)?(?:start(?:\s+(?:again|over))|clear(?:\s+(?:all|it|the\s+list|filters?))?|reset)|เริ่มใหม่|เริ่มต้นใหม่|ล้าง(?:ตัวกรอง|ทั้งหมด)?)[\s.!]*(?:ครับ|ค่ะ|คะ)?$/i;

export const isStartAgain = (text: string) => START_AGAIN.test(text.trim());

/** Words that only say "of this list". "and deceased" is left alone: it is the list's own phrase for including them. */
const LEAD = /^(?:(?:and(?!\s+deceased)|but|now|then|also|only|just|what\s+about|how\s+about|(?:of|from)\s+(?:those|these|them))(?![a-z])|เฉพาะ|เอาแค่|แค่|แล้วก็|แล้ว)[\s,]*/i;

export function takeLead(text: string): { text: string; led: boolean } {
  let rest = text.trim();
  let led = false;
  for (let m = LEAD.exec(rest); m && m[0].length < rest.length; m = LEAD.exec(rest)) {
    rest = rest.slice(m[0].length);
    led = true;
  }
  return { text: rest, led };
}

type BillRange = { from: string; to: string; min: string; max: string };
type BillSet = BillRange & { category: string; supplier: string; animal: string };

/** A new date range or amount range replaces the old one whole; a new category, supplier or animal replaces its own. */
export function mergeBills<T extends BillSet>(current: T, next: Partial<BillSet>): T {
  const out = { ...current };
  if (next.from || next.to) Object.assign(out, { from: next.from ?? "", to: next.to ?? "" });
  if (next.min || next.max) Object.assign(out, { min: next.min ?? "", max: next.max ?? "" });
  for (const key of ["category", "supplier", "animal"] as const) if (next[key]) out[key] = next[key];
  return out;
}

export type PlaceSet = {
  zones: string[];
  enclosure: string;
  status: string;
  unallocated: boolean;
  all: boolean;
  noChip: boolean;
  records: Record<string, string>;
};

/**
 * Residents. The list cannot hold a status beside a place, nor an enclosure outside its zones, so the newest sentence
 * wins and takes the older one off. A record filter replaces the one of its own kind.
 */
export function mergeResidents(current: PlaceSet, next: PlaceSet, zoneOfEnclosure: Map<string, string>): PlaceSet {
  const out: PlaceSet = { ...current, all: current.all || next.all, noChip: current.noChip || next.noChip, records: { ...current.records, ...next.records } };
  if (next.records.kg) delete out.records.weighed;
  if (next.records.weighed) delete out.records.kg;
  if (next.status) Object.assign(out, { status: next.status, zones: [], enclosure: "", unallocated: false });
  if (next.zones.length || next.unallocated) {
    out.status = "";
    if (next.zones.length) out.zones = next.zones;
    if (next.unallocated) out.unallocated = true;
    if (!out.zones.includes(zoneOfEnclosure.get(out.enclosure) ?? "")) out.enclosure = "";
  }
  if (next.enclosure) {
    Object.assign(out, { enclosure: next.enclosure, status: "", unallocated: false });
    if (out.zones.length && !out.zones.includes(zoneOfEnclosure.get(next.enclosure) ?? "")) out.zones = [];
  }
  return out;
}
