import { parseCsv, decodeUtf8Csv } from "@/lib/csv-read";
import { withLabel, type Labels } from "@/lib/i18n/labels";

/**
 * Spreadsheet uploads for the setup wizard (#bulku), in the order the database's own foreign keys fix: zones, then enclosures (which
 * point at zones), then residents and contacts (which point at nothing in this set), then placements (which point at enclosures,
 * residents and contacts). It copies the bills importer's shape (src/lib/bills/import.ts): bytes to rows, each row checked and either
 * good or rejected with a reason, the whole file refused only for a fault in its shape.
 *
 * Differences, on purpose: (1) the sheets check each other, because the catalogue handed in is what the earlier sheets loaded;
 * (2) nothing is applied unless EVERY row is good, so a file with one bad row changes nothing and is fixed in one go;
 * (3) a row whose first cell starts with "#" is a comment, so the template's worked examples are never imported;
 * (4) dates also read as day/month/year, with a Buddhist year (2569) turned into a Christian one, as receipts here are written.
 * Names are matched exactly; a fixed choice (size, type, kind) ignores capitals, which it can do without guessing.
 * Pure and client-safe: it names no role and asks no card.
 */

export const IMPORT_SHEETS = ["zones", "enclosures", "residents", "contacts", "placements"] as const;
export type ImportSheet = (typeof IMPORT_SHEETS)[number];
export const isImportSheet = (s: string): s is ImportSheet => (IMPORT_SHEETS as readonly string[]).includes(s);

/** Columns in the order the downloaded template has them. The file may reorder them, but not add, drop or rename. */
export const SHEET_COLUMNS: Record<ImportSheet, readonly string[]> = {
  zones: ["name", "name_th"],
  enclosures: ["zone", "name", "name_th", "capacity", "notes"],
  residents: ["name", "thai_name", "species", "breed", "sex", "size", "colour", "estimated_age_years", "intake_date", "zone", "enclosure", "diet", "notes"],
  contacts: ["name", "type", "phone", "email", "line_id", "whatsapp", "address", "notes"],
  placements: ["resident", "kind", "date", "zone", "enclosure", "contact", "notes"],
};

/** The sheet that must have been loaded before this one has anything to refer to. */
export const SHEET_NEEDS: Record<ImportSheet, readonly ImportSheet[]> = {
  zones: [],
  enclosures: ["zones"],
  residents: [],
  contacts: [],
  placements: ["enclosures", "residents", "contacts"],
};

export const MAX_ROWS = 500;
export const MAX_BYTES = 1_000_000;
export const RESIDENT_SIZES = ["Small", "Medium", "Large"] as const;
export const CONTACT_TYPES = ["Carer", "Volunteer", "Vendor", "Partner"] as const;
export const PLACEMENT_KINDS = ["Move", "Foster", "Adopt"] as const;

export type Catalogue = {
  zones: readonly { id: string; name: string; protected: boolean }[];
  enclosures: readonly { id: string; name: string; zoneId: string; zoneName: string; protected: boolean }[];
  residents: readonly { id: string; name: string; intakeDate: string | null }[];
  contacts: readonly { id: string; name: string; type: string }[];
  diets: readonly { id: string; name: string; isStandard: boolean }[];
  /** Placement kinds this login may record: the question each kind's own insert policy asks. Omitted = both. */
  may?: { move: boolean; rehome: boolean };
};

export type RejectCode = "cellCount" | "required" | "unknown" | "many" | "exists" | "repeated" | "badDate" | "badNumber" | "badChoice" | "needsBoth" | "notFor" | "beforeStart" | "notCarer" | "noDiet" | "notAllowed";
export type Reject = { line: number; code: RejectCode; column: string; detail: string; cells: string[] };
export type GoodRow = { line: number; cells: string[]; payload: Record<string, string | number | boolean | null | NonNullable<Labels>> };
export type FileFault = { code: "notUtf8" | "utf16" | "empty" | "unterminatedQuote" | "tooBig" | "noFile" | "noRows" } | { code: "badHeader"; detail: string } | { code: "tooManyRows"; detail: string };
export type Parsed = { ok: true; good: GoodRow[]; rejects: Reject[]; header: string[]; total: number } | { ok: false; fault: FileFault };

/** "2026-11-11", or "11/11/2026" (a Buddhist year such as 2569 is read as 2026), as a real calendar date; else null. */
export function readDate(raw: string): string | null {
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (dmy) [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
  else return null;
  if (y >= 2400) y -= 543;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseSheet(sheet: ImportSheet, bytes: Uint8Array, cat: Catalogue, today: string): Parsed {
  if (bytes.length > MAX_BYTES) return { ok: false, fault: { code: "tooBig" } };
  const decoded = decodeUtf8Csv(bytes);
  if (!decoded.ok) return { ok: false, fault: { code: decoded.reason === "not-utf8" ? "notUtf8" : decoded.reason } };
  const parsed = parseCsv(decoded.text);
  if (!parsed.ok) return { ok: false, fault: { code: "unterminatedQuote" } };
  return checkSheet(sheet, parsed.rows, cat, today);
}

type Ctx = { cells: string[]; get: (c: string) => string; line: number; cat: Catalogue; today: string };
type Check = (ctx: Ctx, seen: Map<string, number | string>, fail: (code: RejectCode, column: string, detail?: string) => null) => GoodRow["payload"] | null;

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const pick = <T extends string>(options: readonly T[], raw: string): T | undefined => options.find((o) => same(o, raw));

/** One kind of lookup used by several sheets: exactly one match by name, or a reason. */
function lookup<T>(items: readonly T[], name: (t: T) => string, want: string, column: string, fail: Parameters<Check>[2]): T | null {
  const found = items.filter((i) => name(i) === want);
  if (found.length === 0) return fail("unknown", column, want);
  if (found.length > 1) return fail("many", column, want);
  return found[0];
}

function optionalNumber(ctx: Ctx, column: string, fail: Parameters<Check>[2], whole: boolean): number | null | undefined {
  const raw = ctx.get(column);
  if (!raw) return null;
  const ok = whole ? /^\d{1,6}$/.test(raw) : /^\d{1,3}(\.\d{1,2})?$/.test(raw);
  if (!ok || Number(raw) < 0) return void fail("badNumber", column, raw);
  return Number(raw);
}

/** Zone and enclosure given as a pair (both or neither), resolved against the real enclosures. */
function enclosureOf(ctx: Ctx, fail: Parameters<Check>[2], required: boolean): { id: string; zoneId: string } | null | undefined {
  const zone = ctx.get("zone");
  const enc = ctx.get("enclosure");
  if (!zone && !enc) return required ? void fail("required", "enclosure") : null;
  if (!zone || !enc) return void fail("needsBoth", zone ? "enclosure" : "zone", "zone|enclosure");
  const z = lookup(ctx.cat.zones, (x) => x.name, zone, "zone", fail);
  if (!z) return undefined;
  const e = lookup(ctx.cat.enclosures.filter((x) => x.zoneId === z.id), (x) => x.name, enc, "enclosure", fail);
  return e ? { id: e.id, zoneId: z.id } : undefined;
}

const CHECKS: Record<ImportSheet, Check> = {
  zones(ctx, seen, fail) {
    const name = ctx.get("name");
    if (!name) return fail("required", "name");
    if (ctx.cat.zones.some((z) => z.name === name)) return fail("exists", "name", name);
    const first = seen.get(name);
    if (first) return fail("repeated", "name", name + "|" + first);
    seen.set(name, ctx.line);
    // internal is true for a zone typed in the wizard's own page too: the animals' side, not the public one.
    return { name, labels: withLabel(null, "name", "th", ctx.get("name_th")), internal: true };
  },
  enclosures(ctx, seen, fail) {
    const zoneName = ctx.get("zone");
    const name = ctx.get("name");
    if (!zoneName) return fail("required", "zone");
    if (!name) return fail("required", "name");
    const zone = lookup(ctx.cat.zones.filter((z) => !z.protected), (z) => z.name, zoneName, "zone", fail);
    if (!zone) return null;
    if (ctx.cat.enclosures.some((e) => e.zoneId === zone.id && e.name === name)) return fail("exists", "name", name);
    const key = zone.id + "|" + name;
    const first = seen.get(key);
    if (first) return fail("repeated", "name", name + "|" + first);
    const capacity = optionalNumber(ctx, "capacity", fail, true);
    if (capacity === undefined) return null;
    seen.set(key, ctx.line);
    return { zone_id: zone.id, name, labels: withLabel(null, "name", "th", ctx.get("name_th")), capacity, notes: ctx.get("notes") || null };
  },
  residents(ctx, seen, fail) {
    const name = ctx.get("name");
    if (!name) return fail("required", "name");
    if (ctx.cat.residents.some((r) => r.name === name)) return fail("exists", "name", name);
    const first = seen.get(name);
    if (first) return fail("repeated", "name", name + "|" + first);
    const sizeRaw = ctx.get("size");
    if (!sizeRaw) return fail("required", "size");
    const size = pick(RESIDENT_SIZES, sizeRaw);
    if (!size) return fail("badChoice", "size", sizeRaw + "|" + RESIDENT_SIZES.join(", "));
    const intakeRaw = ctx.get("intake_date");
    if (!intakeRaw) return fail("required", "intake_date");
    const intake = readDate(intakeRaw);
    if (!intake) return fail("badDate", "intake_date", intakeRaw);
    if (intake > ctx.today) return fail("badDate", "intake_date", intakeRaw);
    const age = optionalNumber(ctx, "estimated_age_years", fail, false);
    if (age === undefined) return null;
    const enc = enclosureOf(ctx, fail, false);
    if (enc === undefined) return null;
    let dietId: string | undefined;
    const dietName = ctx.get("diet");
    if (dietName) dietId = lookup(ctx.cat.diets, (d) => d.name, dietName, "diet", fail)?.id;
    else dietId = ctx.cat.diets.find((d) => d.isStandard)?.id ?? (ctx.cat.diets.length === 1 ? ctx.cat.diets[0].id : undefined);
    if (!dietId) return dietName ? null : fail("noDiet", "diet");
    seen.set(name, ctx.line);
    return { name, thai_name: ctx.get("thai_name") || null, species: ctx.get("species") || null, breed: ctx.get("breed") || null, sex: ctx.get("sex") || null, size, colour: ctx.get("colour") || null, estimated_age_years: age, intake_date: intake, enclosure_id: enc?.id ?? null, diet_id: dietId, notes: ctx.get("notes") || null };
  },
  contacts(ctx, seen, fail) {
    const name = ctx.get("name");
    if (!name) return fail("required", "name");
    const typeRaw = ctx.get("type");
    if (!typeRaw) return fail("required", "type");
    const type = pick(CONTACT_TYPES, typeRaw);
    if (!type) return fail("badChoice", "type", typeRaw + "|" + CONTACT_TYPES.join(", "));
    if (ctx.cat.contacts.some((c) => c.name === name && c.type === type)) return fail("exists", "name", name);
    const key = name + "|" + type;
    const first = seen.get(key);
    if (first) return fail("repeated", "name", name + "|" + first);
    seen.set(key, ctx.line);
    const text = (c: string) => ctx.get(c) || null;
    return { name, type, phone: text("phone"), email: text("email"), line_id: text("line_id"), whatsapp: text("whatsapp"), address: text("address"), notes: text("notes") };
  },
  placements(ctx, seen, fail) {
    const who = ctx.get("resident");
    if (!who) return fail("required", "resident");
    const resident = lookup(ctx.cat.residents, (r) => r.name, who, "resident", fail);
    if (!resident) return null;
    const kindRaw = ctx.get("kind");
    if (!kindRaw) return fail("required", "kind");
    const kind = pick(PLACEMENT_KINDS, kindRaw);
    if (!kind) return fail("badChoice", "kind", kindRaw + "|" + PLACEMENT_KINDS.join(", "));
    const dateRaw = ctx.get("date");
    if (!dateRaw) return fail("required", "date");
    const date = readDate(dateRaw);
    if (!date || date > ctx.today) return fail("badDate", "date", dateRaw);
    // A placement may not start before the one it follows: the intake, or the last row for this resident above.
    const floor = seen.get("date|" + resident.id) as string | undefined;
    const earliest = floor ?? resident.intakeDate ?? "";
    if (date < earliest) return fail("beforeStart", "date", date + "|" + earliest);
    let enclosureId: string | null = null;
    let zoneId: string | null = null;
    let carerId: string | null = null;
    if (kind === "Move" ? ctx.cat.may?.move === false : ctx.cat.may?.rehome === false) return fail("notAllowed", "kind", kind);
    if (kind === "Move") {
      if (ctx.get("contact")) return fail("notFor", "contact", "Move");
      const enc = enclosureOf(ctx, fail, true);
      if (!enc) return null;
      [enclosureId, zoneId] = [enc.id, enc.zoneId];
    } else {
      // Foster and Adopt are recorded against the shelter's own Fostered / Adopted place; the person names who has the animal.
      if (ctx.get("zone") || ctx.get("enclosure")) return fail("notFor", ctx.get("zone") ? "zone" : "enclosure", kind);
      const who2 = ctx.get("contact");
      if (!who2) return fail("required", "contact");
      const c = lookup(ctx.cat.contacts, (x) => x.name, who2, "contact", fail);
      if (!c) return null;
      if (c.type !== "Carer") return fail("notCarer", "contact", who2);
      carerId = c.id;
    }
    seen.set("date|" + resident.id, date);
    return { resident_id: resident.id, kind, start_date: date, zone_id: zoneId, enclosure_id: enclosureId, carer_id: carerId, notes: ctx.get("notes") || null };
  },
};

export function checkSheet(sheet: ImportSheet, rows: string[][], cat: Catalogue, today: string): Parsed {
  if (rows.length === 0) return { ok: false, fault: { code: "empty" } };
  const header = rows[0].map((h) => h.trim());
  const wanted = SHEET_COLUMNS[sheet];
  const missing = wanted.filter((c) => !header.includes(c));
  const extra = header.filter((h) => !wanted.includes(h));
  const dupes = header.filter((h, i) => header.indexOf(h) !== i);
  if (missing.length || extra.length || dupes.length) {
    const bits = [
      missing.length ? "missing: " + missing.join(", ") : "",
      extra.length ? "not in the template: " + extra.map((e) => e || "(blank)").join(", ") : "",
      dupes.length ? "repeated: " + dupes.join(", ") : "",
    ].filter(Boolean);
    return { ok: false, fault: { code: "badHeader", detail: bits.join("; ") } };
  }
  // Rows keep their own line number (header is line 1) even when comment rows between them are dropped.
  const body = rows.slice(1).map((cells, i) => ({ cells, line: i + 2 })).filter((r) => !(r.cells[0] ?? "").trim().startsWith("#"));
  if (body.length === 0) return { ok: false, fault: { code: "noRows" } };
  if (body.length > MAX_ROWS) return { ok: false, fault: { code: "tooManyRows", detail: String(MAX_ROWS) } };

  const good: GoodRow[] = [];
  const rejects: Reject[] = [];
  const seen = new Map<string, number | string>();
  for (const { cells, line } of body) {
    const fail = (code: RejectCode, column: string, detail = "") => {
      rejects.push({ line, code, column, detail, cells });
      return null;
    };
    if (cells.length !== header.length) {
      fail("cellCount", "", String(cells.length));
      continue;
    }
    const get = (c: string) => (cells[header.indexOf(c)] ?? "").trim();
    const before = rejects.length;
    const payload = CHECKS[sheet]({ cells, get, line, cat, today }, seen, fail);
    if (payload && rejects.length === before) good.push({ line, cells, payload });
  }
  return { ok: true, good, rejects, header, total: body.length };
}

/** The rejected rows as CSV rows: the file's own line number, its columns, then why. */
export function rejectsAsRows(header: string[], rejects: Reject[], reason: (r: Reject) => string, reasonHeading: string, lineHeading: string): string[][] {
  return [[lineHeading, ...header, reasonHeading], ...rejects.map((r) => [String(r.line), ...header.map((_, i) => r.cells[i] ?? ""), reason(r)])];
}

/**
 * The template: the header, then comment rows (first cell "#") that show a worked example and list what the earlier sheets loaded,
 * written with the shelter's own names, so the typist picks rather than spells. The importer skips comment rows.
 */
export function templateRows(sheet: ImportSheet, cat: Catalogue): string[][] {
  const cols = SHEET_COLUMNS[sheet];
  const row = (v: Record<string, string>) => cols.map((c, i) => (i === 0 ? "# " : "") + (v[c] ?? ""));
  const zones = cat.zones.filter((z) => !z.protected);
  const z0 = zones[0];
  const e0 = cat.enclosures.find((e) => !e.protected && e.zoneId === z0?.id);
  const names = (items: readonly { name: string }[]) => items.slice(0, 40).map((i) => i.name).join(" | ");
  const note = (text: string) => ["# " + text, ...cols.slice(1).map(() => "")];
  const carer = cat.contacts.find((c) => c.type === "Carer");
  const resident = cat.residents[0];
  const diets = cat.diets.map((d) => d.name).join(" | ");
  const examples: Record<ImportSheet, string[][]> = {
    zones: [row({ name: "Dog Yard", name_th: "ลานสุนัข" })],
    enclosures: [row({ zone: z0?.name ?? "Dog Yard", name: "Kennel 1", name_th: "", capacity: "4", notes: "" }), note("Zones you can use: " + (names(zones) || "none yet, load the zones sheet first"))],
    residents: [
      row({ name: "Mali", thai_name: "มะลิ", species: "Dog", breed: "Thai Ridgeback", sex: "Female", size: "Medium", colour: "Brown", estimated_age_years: "3", intake_date: "2026-03-14", zone: z0?.name ?? "", enclosure: e0?.name ?? "", diet: "", notes: "" }),
      note("size: " + RESIDENT_SIZES.join(" | ") + ". intake_date: 2026-03-14 or 14/03/2569. zone and enclosure: both or neither (blank = not yet placed)."),
      note("Diets you can name (blank = the standard one): " + (diets || "none yet")),
    ],
    contacts: [row({ name: "Somchai", type: "Carer", phone: "081 234 5678", email: "", line_id: "", whatsapp: "", address: "", notes: "" }), note("type: " + CONTACT_TYPES.join(" | "))],
    placements: [
      row({ resident: resident?.name ?? "Mali", kind: "Move", date: "2026-04-01", zone: z0?.name ?? "", enclosure: e0?.name ?? "", contact: "", notes: "" }),
      row({ resident: resident?.name ?? "Mali", kind: "Foster", date: "2026-05-01", zone: "", enclosure: "", contact: carer?.name ?? "Somchai", notes: "" }),
      note("kind: Move (needs zone and enclosure), Foster or Adopt (needs a contact of type Carer). Rows for one animal go in date order."),
    ],
  };
  return [[...cols], ...examples[sheet]];
}
