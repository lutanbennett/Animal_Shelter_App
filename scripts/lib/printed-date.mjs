// A date copied exactly as printed on a lab report or bill, turned into YYYY-MM-DD.
//
// The split (docs/decisions/2026-12-09-date-copied-not-read.md): the model only
// TRANSCRIBES the characters on the page; this file decides what they mean. It
// refuses rather than guesses, in the way upload-blood-work.mjs does: a refusal
// is a thrown DateRefusal, nothing is written anywhere here, so nothing is half-done.
//
// WHAT MAKES IT REFUSE
//   - empty text, or text with no recognisable day, month and year
//   - a numeric date whose order cannot be known: 04/05/2025 with no `order`
//     (it is only decided without one when a part is above 12, e.g. 25/04/2025)
//   - a year that is not 4 digits, except 2 digits meaning 2000+yy
//   - a year outside 1990..today (after converting a Buddhist-era year, minus 543)
//   - a day that does not exist in that month (31 พ.ย., 29 Feb 2025)
//   - a date after `today` (the shelter's today, passed in)
//   - a 2-digit year that lands in the future (69 is 2069, not 2026 BE: refused)
//   - more than one date-like thing in the text (copy ONE date)
const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
  jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
  "ม.ค.": 1, "มกราคม": 1, "ก.พ.": 2, "กุมภาพันธ์": 2, "มี.ค.": 3, "มีนาคม": 3,
  "เม.ย.": 4, "เมษายน": 4, "พ.ค.": 5, "พฤษภาคม": 5, "มิ.ย.": 6, "มิถุนายน": 6,
  "ก.ค.": 7, "กรกฎาคม": 7, "ส.ค.": 8, "สิงหาคม": 8, "ก.ย.": 9, "กันยายน": 9,
  "ต.ค.": 10, "ตุลาคม": 10, "พ.ย.": 11, "พฤศจิกายน": 11, "ธ.ค.": 12, "ธันวาคม": 12,
};
const MIN_YEAR = 1990;
const BUDDHIST_OFFSET = 543;

export class DateRefusal extends Error {
  constructor(message, printed) {
    super(message);
    this.printed = printed;
  }
}

const pad = (n) => String(n).padStart(2, "0");

function daysIn(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * @param {string} printed  the characters as copied from the page
 * @param {{order?: "dmy"|"mdy"|"ymd", today: string}} opts
 *   `order` is what the report's layout notes say; without it a numeric date
 *   is accepted only when it is unambiguous. `today` is YYYY-MM-DD, required.
 * @returns {{iso: string, buddhist: boolean}}
 */
export function parsePrintedDate(printed, opts = {}) {
  const refuse = (why) => {
    throw new DateRefusal(`"${printed}": ${why}`, printed);
  };
  const { order, today } = opts;
  if (!today || !/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error("parsePrintedDate needs today as YYYY-MM-DD");
  if (typeof printed !== "string" || !printed.trim()) return refuse("nothing was copied");

  let s = printed
    .replace(/[๐-๙]/g, (c) => String(THAI_DIGITS.indexOf(c)))
    .replace(/\s+/g, " ")
    .trim();
  // Drop a time of day; it is not part of the date.
  s = s.replace(/\b\d{1,2}:\d{2}(:\d{2})?\s*(am|pm|น\.)?/gi, "").trim();

  let d, m, y, yearDigits, buddhistPrinted = false;
  const numeric = [...s.matchAll(/(\d{1,4})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{1,4})/g)];
  const named = [...s.matchAll(/(\d{1,2})\s*([^\s\d,\/]+(?:\.[^\s\d,\/]*)*)\s*,?\s*(\d{2,4})/g)]
    .filter((x) => MONTHS[x[2].toLowerCase()] !== undefined);
  if (numeric.length + named.length !== 1) {
    return refuse(numeric.length + named.length === 0 ? "no day, month and year found" : "more than one date in the text");
  }

  if (named.length) {
    const x = named[0];
    d = +x[1]; m = MONTHS[x[2].toLowerCase()]; y = +x[3]; yearDigits = x[3].length;
  } else {
    const [, a, b, c] = numeric[0];
    const A = +a, B = +b, C = +c;
    if (a.length === 4) {
      if (order && order !== "ymd") return refuse(`year first, but the report's order is ${order}`);
      y = A; m = B; d = C; yearDigits = 4;
    } else {
      yearDigits = c.length;
      y = C;
      let o = order;
      if (!o || o === "ymd") {
        // Order unknown: decide only if one reading is impossible.
        if (A > 12 && B <= 12) o = "dmy";
        else if (B > 12 && A <= 12) o = "mdy";
        else if (A === B) o = "dmy"; // same either way
        else return refuse("day and month could be either way round (04/05 is 4 May or 5 April); give the report's order");
      }
      if (o === "dmy") { d = A; m = B; } else { m = A; d = B; }
    }
  }

  if (yearDigits === 2) y += 2000;
  else if (yearDigits !== 4) return refuse("the year is neither 2 nor 4 digits");
  else if (y >= 2400 && y <= 2700) { y -= BUDDHIST_OFFSET; buddhistPrinted = true; }
  if (y < MIN_YEAR) return refuse(`year ${y} is before ${MIN_YEAR}`);
  if (m < 1 || m > 12) return refuse(`month ${m} does not exist`);
  if (d < 1 || d > daysIn(y, m)) return refuse(`day ${d} does not exist in ${y}-${pad(m)}`);
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  if (iso > today) return refuse(`${iso} is in the future (today is ${today})`);
  return { iso, buddhist: buddhistPrinted };
}
