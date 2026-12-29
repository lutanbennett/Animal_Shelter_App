import type { Dictionary } from "./i18n/dictionaries/en";
import type { Locale } from "./i18n/locales";

// Each locale maps to a fixed BCP-47 tag, used for the *number* formats
// below (grouping separators, the baht symbol), which every ICU agrees on.
const NUMBER_LOCALE_TAG: Record<Locale, string> = {
  en: "en-GB",
  th: "th-TH",
  // Lao, in the Gregorian year: Lao papers write 2026, not the Buddhist-era 2569.
  lo: "lo-LA",
};

/** The BCP-47 tag Intl wants for a language: the one place a date or number formatter learns it. */
export const intlTag = (locale: Locale): string => NUMBER_LOCALE_TAG[locale];

// Dates are assembled by hand rather than through toLocaleDateString():
// even with the locale pinned, the abbreviated month comes from the
// runtime's ICU data, and Node/Chrome (CLDR 38+) write "20 Sept 2026" for
// en-GB where iOS Safari writes "20 Sep 2026" — a hydration mismatch on
// every client component that shows a date, first seen on a phone on
// 2026-09-21. A fixed table gives the same string everywhere. Thai dates
// are in the Buddhist Era (year + 543), which is how Thai staff read and
// write dates day to day (decided 2026-09-20; see docs/decisions.md);
// only display is affected — dates are stored and submitted as ISO
// Gregorian, and the browser's native date inputs stay Gregorian.
const SHORT_MONTHS: Record<Locale, readonly string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  th: ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."],
  lo: ["ມ.ກ.", "ກ.ພ.", "ມ.ນ.", "ມ.ສ.", "ພ.ພ.", "ມິ.ຖ.", "ກ.ລ.", "ສ.ຫ.", "ກ.ຍ.", "ຕ.ລ.", "ພ.ຈ.", "ທ.ວ."],
};

/**
 * The pieces of a moment on the shelter's clock (SHELTER_TIME_ZONE), never the runtime's:
 * a Cloudflare Worker runs in UTC, the Pi in whatever its system says, a phone in its owner's.
 * A date-only value ("2026-09-20") is already a calendar day and is read as one, in any zone.
 */
function dateParts(value: string | number | Date, locale: Locale, zone: string = SHELTER_TIME_ZONE) {
  let year: number;
  let month: number;
  let day: number;
  let hour = 0;
  let minute = 0;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    [year, month, day] = value.split("-").map(Number);
  } else {
    ({ year, month, day, hour, minute } = zoneParts(new Date(value).getTime(), zone));
  }
  return {
    day,
    month: SHORT_MONTHS[locale][month - 1],
    year: locale === "th" ? year + 543 : year,
    time: `${hour}:${String(minute).padStart(2, "0")}`,
  };
}

/** A bare year as the page's date words show it: 2026 in English, the Buddhist-era 2569 in Thai (the same era formatDate uses). */
export const formatYear = (year: number, locale: Locale = "en") => dateParts(`${year}-01-01`, locale).year;

/** "20 Sep 2026" / "20 ก.ย. 2569". */
export function formatDate(value: string | null | undefined, locale: Locale = "en") {
  if (!value) return "—";
  if (Number.isNaN(new Date(value).getTime())) return value;
  const { day, month, year } = dateParts(value, locale);
  return `${day} ${month} ${year}`;
}

/** "20 Sep 2026, 14:05" / "20 ก.ย. 2569 14:05" — the shapes en-GB and th-TH produced. */
export function formatDateTime(
  value: string | null | undefined,
  locale: Locale = "en",
) {
  if (!value) return "—";
  const { day, month, year, time } = dateParts(value, locale);
  return locale === "th" ? `${day} ${month} ${year} ${time}` : `${day} ${month} ${year}, ${time}`;
}

/**
 * The shelter's clock. Everything the app calls a "date" — an intake date,
 * a dose administered, a diet's start — is a calendar day *at the shelter*,
 * not an instant, so it has to be read in the shelter's zone rather than in
 * the viewer's or the server's. Cloudflare Workers run in UTC wherever they
 * are and Thailand is UTC+7, so `new Date().toISOString().slice(0, 10)`
 * returned *yesterday* between 00:00 and 07:00 local, every day, for
 * everyone: an overnight intake could not be dated today, because the same
 * value was also the input's `max` (backlog d98695a, fixed 2026-09-23; see
 * docs/decisions.md).
 */
export const SHELTER_TIME_ZONE = "Asia/Bangkok";
// ^ the FALLBACK zone only: a shelter's own zone is shelters.time_zone, read per request (shelterRegionOfRequest, useShelterZone)
// and passed to each helper below as its `zone` argument (#regst t8). A caller that has no zone to hand still gets this one.

// One formatter per zone, built once. The parts are read by name rather than taking a formatted
// string whole: this file already declines to trust locale output to be byte-identical across
// runtimes (see SHORT_MONTHS), and unlike a label on screen these values are written to date columns.
const ZONE_FORMATS = new Map<string, Intl.DateTimeFormat>();
function zoneFormat(zone: string): Intl.DateTimeFormat {
  let f = ZONE_FORMATS.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    ZONE_FORMATS.set(zone, f);
  }
  return f;
}

/** The clock on the wall in `zone` at the instant `at` (ms since the epoch). */
function zoneParts(at: number, zone: string) {
  const parts = zoneFormat(zone).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
    hour: part("hour"),
    minute: part("minute"),
    second: part("second"),
  };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Today at the shelter, as YYYY-MM-DD. The default for every date input,
 * and the `max` for any date that cannot be in the future. Identical on the
 * server and in the browser, so it is also safe as a hydrated default.
 */
export function todayIso(now: Date | number = Date.now(), zone: string = SHELTER_TIME_ZONE): string {
  const p = zoneParts(new Date(now).getTime(), zone);
  return `${String(p.year).padStart(4, "0")}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** The shelter day a moment falls on (an ISO timestamp, a Date or ms). */
export function shelterDayOf(value: string | number | Date, zone: string = SHELTER_TIME_ZONE): string {
  return todayIso(new Date(value), zone);
}

/** The shelter's clock time at a moment, "HH:MM" (24-hour). */
export function shelterClock(value: string | number | Date, zone: string = SHELTER_TIME_ZONE): string {
  const p = zoneParts(new Date(value).getTime(), zone);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** How far the zone's clock is ahead of UTC at `at`, in ms. */
function zoneOffsetMs(at: number, zone: string): number {
  const p = zoneParts(at, zone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000;
}

/**
 * The instant at which the clock in `zone` reads `day` at `hour`:`minute`. Right on a day the clocks
 * change: the offset is measured at the answer, not at the question. (A wall time that does not
 * exist, the hour skipped in spring, lands an hour later; one that happens twice, in autumn, gives
 * one of its two occurrences.)
 */
export function zonedMoment(
  day: string,
  hour = 0,
  minute = 0,
  zone: string = SHELTER_TIME_ZONE,
): Date {
  const [y, m, d] = day.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d, hour, minute);
  const first = wall - zoneOffsetMs(wall, zone);
  return new Date(wall - zoneOffsetMs(first, zone));
}

/**
 * The instant a shelter calendar day begins (00:00 in Chiang Mai is 17:00 UTC the day before). The
 * bound for comparing a timestamptz column (placement_history.start_date,
 * clinic_visits.appointment_date) against a shelter date. Building it with `new Date(y, m, 1)` used
 * the runtime's zone instead, so on Cloudflare (UTC) anything recorded before 07:00 on the 1st
 * fell into the previous month (Dashboard follow-ups (e)).
 */
export function shelterMidnight(isoDate: string, zone: string = SHELTER_TIME_ZONE): Date {
  return zonedMoment(isoDate, 0, 0, zone);
}

/**
 * A browser datetime-local value ("2026-12-20T09:30") read as the shelter's wall clock, not the server's (CR-35).
 * Null when it is not that shape.
 */
export function shelterLocalDateTime(local: string, zone: string = SHELTER_TIME_ZONE): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(local.trim());
  if (!m) return null;
  const d = zonedMoment(m[1], Number(m[2]), Number(m[3]), zone);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** `day` at midday on the shelter's clock: the moment a "day only" value is stored at. */
export function shelterNoon(isoDate: string, zone: string = SHELTER_TIME_ZONE): Date {
  return zonedMoment(isoDate, 12, 0, zone);
}

/** A moment as the shelter's wall time with its real offset: "2026-12-20T03:00:00+07:00". */
export function shelterDateTimeWithOffset(instant: Date, zone: string = SHELTER_TIME_ZONE): string {
  const at = instant.getTime();
  const p = zoneParts(at, zone);
  const off = Math.round(zoneOffsetMs(at, zone) / 60000);
  const sign = off < 0 ? "-" : "+";
  const abs = Math.abs(off);
  return `${String(p.year).padStart(4, "0")}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}${sign}${pad2(Math.floor(abs / 60))}:${pad2(abs % 60)}`;
}

/** The shelter month ("YYYY-MM") a timestamp or date falls in. */
export function shelterMonthKey(value: string | number | Date): string {
  // A date-only value is already a shelter date; reading it through Date
  // would treat it as UTC midnight, which is the same day here but needn't be.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value.slice(0, 7);
  return todayIso(new Date(value)).slice(0, 7);
}

/** "YYYY-MM" moved by `months`, as pure calendar arithmetic. */
export function addMonthsToKey(key: string, months: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Calendar arithmetic on a YYYY-MM-DD string, done in UTC so that it stays
 * pure date arithmetic whatever zone the runtime is in: `addDaysIso(todayIso(), 1)`
 * is tomorrow at the shelter, not the instant 24 hours from now. Use this
 * rather than setDate()/setUTCDate() on a Date built from a shelter date —
 * that mixes the two and drifts by a day.
 */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const MS_PER_YEAR = 1000 * 60 * 60 * 24 * 365.25;

// Ages are always a staff estimate (the shelter never has a real DOB), so
// estimated_age_years is "age as guessed on age_estimated_on" and keeps
// aging from that date — a "~5 years old" recorded at intake reads "~6
// years old" a year later, instead of staying frozen at whatever was typed
// in on day one. Rounded to the nearest half year.
export function estimatedAgeNow(
  estimatedAgeYears: number | null | undefined,
  estimatedOn?: string | null,
  now: number = Date.now(),
): number | null {
  if (estimatedAgeYears == null) return null;

  const elapsedYears = estimatedOn
    ? Math.max(0, (now - new Date(estimatedOn).getTime()) / MS_PER_YEAR)
    : 0;
  return Math.round((estimatedAgeYears + elapsedYears) * 2) / 2;
}

export function formatAge(
  t: Dictionary,
  estimatedAgeYears: number | null | undefined,
  estimatedOn?: string | null,
) {
  const age = estimatedAgeNow(estimatedAgeYears, estimatedOn);
  if (age == null) return t.format.ageUnknown;
  return t.format.ageEstimated(age);
}

// The kilogram abbreviation per locale — Thai writes it กก., and it appears
// beside numbers in too many places (tiles, chart, list, form suffix) to
// carry through the dictionary each time.
const KG_UNIT: Record<Locale, string> = { en: "kg", th: "กก.", lo: "ກກ." };

export function weightUnit(locale: Locale = "en") {
  return KG_UNIT[locale];
}

// Weights are stored as unbounded numeric; PostgREST hands them back as JS
// numbers, so 12.50 arrives as 12.5. Shown to two decimals at most (the
// scales the shelter uses read to 10 g) with the locale's separators.
export function formatWeightKg(kg: number, locale: Locale = "en") {
  return `${kg.toLocaleString(NUMBER_LOCALE_TAG[locale], {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${KG_UNIT[locale]}`;
}

// A signed change between two readings, for the trend indicators: "+0.4 kg"
// / "−0.4 kg" / "±0 kg". Uses a real minus sign so it doesn't read as a dash.
export function formatWeightDelta(deltaKg: number, locale: Locale = "en") {
  const rounded = Math.round(deltaKg * 100) / 100;
  if (rounded === 0) return `±0 ${KG_UNIT[locale]}`;
  const sign = rounded > 0 ? "+" : "−";
  return `${sign}${formatWeightKg(Math.abs(rounded), locale)}`;
}

// Axis-tick dates: "3 Sep" inside a year, "Sep 2026" once the range is long
// enough for the month alone to be ambiguous.
export function formatAxisDate(
  value: string | number | Date,
  locale: Locale = "en",
  withYear = false,
) {
  const { day, month, year } = dateParts(value, locale);
  return withYear ? `${month} ${year}` : `${day} ${month}`;
}

/** A plain number to at most three decimals, with the locale's separators (meter units). */
export function formatNumber(n: number, locale: Locale = "en") {
  return n.toLocaleString(NUMBER_LOCALE_TAG[locale], { maximumFractionDigits: 3 });
}

/**
 * MONEY THAT BELONGS TO THE SHELTER (#regst t3). The currency is the shelter's own setting (shelters.currency_code, read once per
 * request by shelterRegionOfRequest and handed down as `region.currencyCode`), and "THB" is only what is used when nothing
 * is passed, which is what a Thai shelter has. An amount is a number and is never converted: only how it looks follows the code.
 * The code is checked for FORMAT only when saved, so a well-formed one that does not exist ("QQQ") must never throw: it prints
 * the code beside the number. Decimal places follow the currency (a yen has none).
 * Money that is Thai whatever the setting (PromptPay, the Thai e-donation file, a shop priced in baht) calls these with no code,
 * or uses its own fixed text; docs/decisions/2026-12-21-tax-and-currency.md lists which.
 */
export const DEFAULT_CURRENCY = "THB";

const DIGITS = new Map<string, number>();
/** How many decimals the currency itself uses (2 for baht and dollars, 0 for yen); 2 when the code is not one the runtime knows. */
export function currencyDigits(code: string): number {
  let d = DIGITS.get(code);
  if (d === undefined) {
    try {
      d = new Intl.NumberFormat("en", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits ?? 2;
    } catch {
      d = 2;
    }
    DIGITS.set(code, d);
  }
  return d;
}

function money(amount: number, locale: Locale, currency: string, minFrac: number, maxFrac: number): string {
  const digits = currencyDigits(currency);
  // A currency with no or one decimal place (a yen) never shows the extra ones; any other is left as asked, so a unit cost keeps its four.
  const max = digits < 2 && digits < maxFrac ? digits : maxFrac;
  const min = Math.min(minFrac, max);
  try {
    return amount.toLocaleString(NUMBER_LOCALE_TAG[locale], { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: min, maximumFractionDigits: max });
  } catch {
    // A code the runtime cannot format: the code and the number, never an error on a page.
    return `${currency} ${amount.toLocaleString(NUMBER_LOCALE_TAG[locale], { minimumFractionDigits: min, maximumFractionDigits: max })}`;
  }
}

/** Whole units: totals and invoice figures. The name is historical: it formats the shelter's currency (baht when none is given). */
export function formatBaht(amount: number, locale: Locale = "en", currency: string = DEFAULT_CURRENCY) {
  return money(amount, locale, currency, 0, 0);
}

// Month-column labels for the visits-per-month chart: "Sep", with the year
// added where a run of months crosses into a new one ("Jan 2027").
export function formatMonth(
  value: string | number | Date,
  locale: Locale = "en",
  withYear = false,
) {
  const { month, year } = dateParts(value, locale);
  return withYear ? `${month} ${year}` : month;
}

// A unit price — per tablet, per ml, per dose — is often a few baht and
// change, so unlike formatBaht (whole baht, for totals and invoice figures)
// this keeps up to two decimals, matching the numeric(12, 2) the prices are
// stored in. "฿2.50", "฿120".
export function formatBahtPrice(amount: number, locale: Locale = "en", currency: string = DEFAULT_CURRENCY) {
  return money(amount, locale, currency, 0, 2);
}

// A donation amount: whole baht shown whole ("฿1,200"), anything with satang
// shown to two places ("฿4,300.50", never formatBahtPrice's "฿4,300.5"),
// because it has to agree with the receipt, which prints 4,300.50.
export function formatBahtExact(amount: number, locale: Locale = "en", currency: string = DEFAULT_CURRENCY) {
  const whole = Number.isInteger(Math.round(amount * 100) / 100);
  return money(amount, locale, currency, whole ? 0 : 2, 2);
}

// The largest numeric(12, 2) there is — the type every price column uses.
const MAX_BAHT = 9_999_999_999.99;

export type ParsedBaht = { ok: true; value: number | null } | { ok: false };

/**
 * A baht amount typed into a form (0071's price fields). Blank is a real
 * answer — null, "nobody has priced this yet" — and anything that isn't a
 * non-negative number in range is rejected rather than coerced, because
 * the one thing the cashflow forecast must never do is invent a zero.
 * Rounded to two decimals so what is stored is what was shown.
 */
export function parseBahtAmount(raw: string | null | undefined): ParsedBaht {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) return { ok: true, value: null };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > MAX_BAHT) return { ok: false };
  return { ok: true, value: Math.round(value * 100) / 100 };
}

// A medicine's or a food's cost per base unit (cost_per_unit, numeric(12, 4)
// since 0161): a sack of kibble priced per gram is a few hundredths of a
// baht, which two places would round to 0.06 or refuse. Only these two
// columns take four places; every other price is still whole satang.
export const UNIT_COST_DECIMALS = 4;
const MAX_UNIT_COST = 99_999_999.9999;

export function roundUnitCost(value: number) {
  return Math.round(value * 10 ** UNIT_COST_DECIMALS) / 10 ** UNIT_COST_DECIMALS;
}

/** As parseBahtAmount, for a cost per unit: up to four decimals. */
export function parseUnitCost(raw: string | null | undefined): ParsedBaht {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) return { ok: true, value: null };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > MAX_UNIT_COST) return { ok: false };
  return { ok: true, value: roundUnitCost(value) };
}

/** As formatBahtPrice, for a cost per unit: "฿0.0567", "฿2.5", "฿120". */
export function formatUnitCost(amount: number, locale: Locale = "en", currency: string = DEFAULT_CURRENCY) {
  return money(amount, locale, currency, 0, UNIT_COST_DECIMALS);
}

/** "Sep 2026" / "ก.ย. 2569", for a date known only to the month. */
export function formatMonthYear(value: string, locale: Locale = "en") {
  const { month, year } = dateParts(value, locale);
  return `${month} ${year}`;
}

/** A project's date as saved: a month and year when only the month is known (the stored 1st is never shown), else the day. */
export function formatProjectDate(value: string, precision: "day" | "month", locale: Locale = "en") {
  return precision === "month" ? formatMonthYear(value, locale) : formatDate(value, locale);
}

/** The same date for a machine (<time dateTime>, JSON-LD): YYYY-MM when only the month is known. */
export const projectDateIso = (value: string, precision: "day" | "month") => (precision === "month" ? value.slice(0, 7) : value);

/** A sum in any currency, with its symbol; whole amounts carry no decimals. */
export function formatCurrency(amount: number, currency: string, locale: Locale = "en") {
  return money(amount, locale, currency, Number.isInteger(amount) ? 0 : 2, 2);
}
