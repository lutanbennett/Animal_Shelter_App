/**
 * The meter reading a utility bill's description holds (#blimp t16). Pure. Three wordings are in the shelter's history:
 * faces "meter 3884 to 3898 = 14 units"; two dated reads "meter 0936 read 31/08/67, 0936 read 31/07/67, 0 units used" (and the
 * Thai "water: meter N on <date>, previous M on <date>"); and a unit count with no faces "52.00 units". What it cannot read
 * without guessing it leaves null: a row with neither a closing reading nor a unit count gets no reading at all.
 */
export type ReadingText = {
  opening: number | null;
  closing: number | null;
  units: number | null;
  rate: number | null;
  /** The date of the closing and opening reads, when written as dd/mm/yy or dd/mm/yyyy. */
  end: string | null;
  start: string | null;
};

const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+)`;
const num = (s: string) => Number(s.replace(/,/g, ""));

/** "31/08/67" (Thai year, short), "31/08/2567" or "31/08/2024" as an ISO day, or null. */
function readDate(raw: string | undefined): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(raw ?? "");
  if (!m) return null;
  let y = Number(m[3]);
  if (m[3].length === 2) y += 2500;
  if (y > 2400) y -= 543;
  const d = new Date(Date.UTC(y, Number(m[2]) - 1, Number(m[1])));
  return d.getUTCDate() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 ? d.toISOString().slice(0, 10) : null;
}

export function parseReading(description: string): ReadingText | null {
  const out: ReadingText = { opening: null, closing: null, units: null, rate: null, end: null, start: null };

  const range = new RegExp(String.raw`meter\s+${NUM}\s+to\s+${NUM}`, "i").exec(description) ?? new RegExp(String.raw`\(\s*${NUM}\s+to\s+${NUM}\s*\)`, "i").exec(description);
  const reads = new RegExp(String.raw`meter\s+${NUM}(?:\s*\([^)]*\))?\s+(?:read|on)\s+([^,]*),\s*(?:previous\s+)?${NUM}\s+(?:read|on)\s+([^,;]*)`, "i").exec(description);
  const still = new RegExp(String.raw`meter\s+${NUM}\s+unchanged`, "i").exec(description);
  if (range) {
    out.opening = num(range[1]);
    out.closing = num(range[2]);
  } else if (reads) {
    out.closing = num(reads[1]);
    out.opening = num(reads[3]);
    out.end = readDate(reads[2].trim());
    out.start = readDate(reads[4].trim());
  } else if (still) {
    out.opening = out.closing = num(still[1]);
  }

  // Several unit counts mean one bill for several months: which is this reading's is not knowable, so none is taken.
  const units = [...description.matchAll(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*units?\b(?!\s+written)/gi)];
  if (units.length === 1) out.units = num(units[0][1]);
  const rate = /(?:units?(?:\s+used)?\s*(?:@|at)|@)\s*(\d+(?:\.\d+)?)/i.exec(description);
  if (rate) out.rate = Number(rate[1]);

  if (out.closing == null && out.units == null) return null;
  if (out.start && out.end && out.start > out.end) out.start = null;
  return out;
}
