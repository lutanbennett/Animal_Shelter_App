#!/usr/bin/env node
/**
 * Turn the shelter's hand-kept receipts spreadsheet into the file Bills -> Import accepts (#bcats, #blimp).
 *
 *   node scripts/bills-import-convert.mjs <their.csv> <out.csv> [--suppliers map.csv] [--rules rules.json] [--places map.csv] [--dates undated.csv] [--only general|utility]
 *
 * --only writes one of the two uploads (shop and vet bills = general, utility bills = utility); absent = both, as before.
 * Rows of the other kind are left out of every output and counted as held back in the report (the 2026-12-11 two-upload split).
 *
 * Reads one file, writes files next to <out.csv>, touches no database. Re-runnable: the same input always gives the same output.
 * Their six columns (Date, Date (Thai BE), Category, Description, Location, Amount (THB)) become the importer's nine
 * (destination, kind, place, account, amount, date, covers_month, photo_filename, description).
 *
 * What it writes, all beside <out.csv>:
 *   <out>                  the import file
 *   <out>.report.txt       counts only, safe to quote
 *   <out>.unplaced.csv     every row it could not place, and why (real data: stays in .local/)
 *   <out>.suppliers.csv    each distinct Location on a non-utility bill, with its count and two columns to fill:
 *                          "supplier name" and "supplier location" (blank = none yet); pass the file back with --suppliers, re-run.
 *                          The account is COMPOSED from the two by branchLabel(), the function the importer's catalogue uses, so the
 *                          map cannot disagree with what the importer matches (docs/decisions/2026-12-11-bills-supplier-map-two-columns.md)
 *   <out>.review.xlsx      two sheets to review before anything is created: Suppliers, and Supplier locations (with "written as")
 *   <out>.no-name.csv     one row per import row (row = the import file's own line number): no_name_on_receipt true/false, for load-bills.mjs
 *   <out>.vat.csv         the same, for the VAT the receipt STATES (vat_amount, blank when none); amount stays the gross
 *   <out>.lines.csv       the bill's lines split out of its description (row, position, description, amount; blank amount = not
 *                          priced), only for the categories that are lists of items (scripts/lib/bills-split.mjs, #blimp t27).
 *                          A row with no lines here stays one line. The note keeps the whole description either way.
 *   <out>.places.csv       each own property found on a utility bill, with its count (a report: names are set in the --places file)
 *   <out>.undated.csv      every row whose Date is not a full day (#blimp t20), with a blank "date to use" for a person to fill from the
 *                          photograph: a day (dd/mm/yyyy), a month (mm/yyyy), a year, or `(cannot be dated)` once they have looked and cannot.
 *                          Pass the filled file back with --dates and re-run; what was filled is carried into the next copy, so no work is lost.
 *                          Rows nobody has dated still import, at the precision their Date holds (0511): never on an invented day.
 *                          docs/decisions/2026-12-13-bills-no-date-path.md records the choice. Real data: stays in .local/.
 *
 * The supplier map may carry a "disposition" column: "quarantine" (looked at; a person will tag it in the queue) or
 * "no-name-on-the-receipt" (looked at; the receipt has no name, the same as the (no name on receipt) marker). Blank = as before.
 *
 * --rules is the PRIVATE supplier description rules file (#blimp t41): a JSON array of { "when": { "location", "description" }, "supplier" }.
 * A general bill whose Location is exactly "location" and whose Description matches "description" (a /source/flags pattern, as --places
 * reads them) is named "supplier", BEFORE the map is asked. "location" left out = any location. An optional "bills" is the author's own
 * count, reported beside what the rule actually matched; any other key is refused. Read by readRules(); no rule lives in this script.
 * The report says, per rule, what it matched at its location and what its description matches anywhere, so the scope can be judged.
 *
 * --places is the PRIVATE file of the shelter's own properties (#blimp t37): columns "pattern", "address-derived property" and,
 * optionally, "place name to use" (readPlaces). No address is kept in this public script. Without it a run that includes utility
 * bills stops with a message (NO_PLACES_FILE); --only general needs none. The file lives in the main checkout's gitignored .local/.
 *
 * THE DATA IS FINANCIAL AND THE REPO IS PUBLIC: nothing here prints a supplier, an amount or a description to the console.
 * docs/decisions/2026-12-11-bills-import-file-conversion.md records the mapping and why.
 */
import { readFileSync, writeFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { decodeUtf8Csv, parseCsv } from "../src/lib/csv-read.ts";
import { branchLabel } from "../src/lib/suppliers/locations.ts";
import { vatCheck } from "../src/lib/bills/vat.ts";
import { splitDescription } from "./lib/bills-split.mjs";
import { invoiceNumber } from "./lib/bills-invoice.mjs";

const IMPORT_COLUMNS = ["destination", "kind", "place", "account", "amount", "date", "covers_month", "photo_filename", "description", "invoice_number"];

/** Their category -> the kind's LABEL in Bills -> Settings. Exact labels: the importer matches names exactly. */
export const KIND_FOR_CATEGORY = {
  "Food supplies": "Food",
  "Meds & medical supplies": "Medicine",
  "Building & hardware": "Materials and equipment",
  "General supplies": "Materials and equipment",
  Fuel: "Fuel",
  Vehicle: "Vehicle Repairs", // or Vehicle Fees: see vehicleKind()
  "Police protection": "Police Protection",
  Unclassified: "Other",
};
/** Kinds the file needs that the shelter did not have on 2026-12-10 (production list read from Bills -> Settings). */
export const KINDS_TO_ADD = ["Fuel", "Vehicle costs", "Vehicle Repairs", "Vehicle Fees", "Police Protection", "Other"];

/** "Vehicle costs" is a heading that holds no bills: a licence, registration, road tax or insurance charge is a fee, all else a repair. */
export const vehicleKind = (description) => (/licen[cs]e fee|registration|road tax|insurance|ค่าธรรมเนียม|ภาษีรถ|ภาษีประจำปี|พ\.ร\.บ/i.test(description) ? "Vehicle Fees" : "Vehicle Repairs");
const UTILITIES = "Utilities";

// ---- reading ---------------------------------------------------------------------------------------------------------

const pad = (n, w = 2) => String(n).padStart(w, "0");

/** dd/mm/yyyy -> yyyy-mm-dd when it is a real day; month-only, year-only, "not legible" and "dd/mm" pass as the importer reads them. */
export function convertDate(raw) {
  const v = raw.trim();
  if (!v) return { text: "unreadable", how: "blank" };
  const full = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
  if (full) {
    const [d, m, y] = [Number(full[1]), Number(full[2]), Number(full[3])];
    const t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return { text: v, how: "badday" };
    return { text: `${y}-${pad(m)}-${pad(d)}`, how: "day", month: `${y}-${pad(m)}` };
  }
  const mm = /^(\d{1,2})\/(\d{4})$/.exec(v);
  if (mm) return { text: `${pad(mm[1])}/${mm[2]}`, how: "month", month: `${mm[2]}-${pad(mm[1])}` };
  if (/^\d{4}$/.test(v)) return { text: v, how: "year" };
  if (/^not legible$/i.test(v)) return { text: "not legible", how: "none" };
  if (/^\d{1,2}\/\d{1,2}$/.test(v)) return { text: v, how: "nodayyear" };
  return { text: v, how: "unknown" };
}

/** What each date shape is called in the report and the undated sheet. Everything but "day" goes to the sheet. */
export const DATE_SHAPES = { none: "not legible", month: "month only", year: "year only", blank: "blank", nodayyear: "day and month, no year", badday: "not a real day", unknown: "not a date" };
/** How much each shape says: a person's date may narrow a row, never widen it. */
const RANK = { day: 3, month: 2, year: 1 };
/** Typed in "date to use" when a person has looked at the photograph and the date cannot be read: the row keeps what it has. */
export const CANNOT_BE_DATED = "(cannot be dated)";

/**
 * A date a person typed in "date to use": dd/mm/yyyy or yyyy-mm-dd (a day), mm/yyyy or yyyy-mm (a month), yyyy (a year), Gregorian,
 * 2020-2030 (the file's range). Returns convertDate's shape, or { error } saying what is wrong. Never guesses: a Buddhist-era year is refused.
 */
export function filledDate(raw) {
  const v = raw.trim();
  const iso = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(v);
  const text = iso ? (iso[3] ? `${iso[3]}/${iso[2]}/${iso[1]}` : `${iso[2]}/${iso[1]}`) : v;
  const y = Number((/(\d{4})$/.exec(text) ?? [])[1]);
  if (y > 2400) return { error: `"${v}" looks like a Buddhist-era year: write it as the Date column does (${y - 543}, not ${y})` };
  const d = convertDate(text);
  if (!RANK[d.how]) return { error: `"${v}" is not a day (dd/mm/yyyy), a month (mm/yyyy) or a year (yyyy)` };
  if (y < 2020 || y > 2030) return { error: `"${v}" is outside 2020-2030, the years this file covers` };
  return d;
}

/**
 * The filled undated sheet, read BY HEADER NAME: "line", "date as written", "date to use". Returns Map<line, { written, use }>,
 * filled rows only (a blank "date to use" is "not looked at yet"). convert() checks every entry against the file it is given.
 */
export function readDates(path) {
  const map = new Map();
  if (!path) return map;
  const [head, ...rest] = readCsv(path);
  const names = head.map((h) => h.trim().toLowerCase());
  const at = (n) => {
    const i = names.indexOf(n);
    if (i < 0) throw new Error(`${path}: no "${n}" column (found: ${head.join(", ")}). Pass the <out>.undated.csv the converter wrote, filled in.`);
    return i;
  };
  const [cLine, cWritten, cUse] = ["line", "date as written", "date to use"].map(at);
  for (const r of rest) {
    const use = r[cUse]?.trim() ?? "";
    if (!use) continue;
    const line = Number(r[cLine]);
    if (!Number.isInteger(line) || line < 2) throw new Error(`${path}: "${r[cLine]}" is not a line number`);
    if (map.has(line)) throw new Error(`${path}: line ${line} appears twice`);
    map.set(line, { written: r[cWritten]?.trim() ?? "", use });
  }
  return map;
}

/** "1,040.00" -> "1040.00"; anything else not a plain amount comes back null. */
export function convertAmount(raw) {
  const v = raw.trim().replace(/,/g, "");
  return /^\d+(\.\d{1,2})?$/.test(v) ? v : null;
}

// ---- utility bills: type, month, property ---------------------------------------------------------------------------

/** Description first, then the supplier/property text in Location: the two together type what the supplier alone cannot. */
export function utilityKind(description, location) {
  const d = description.trim();
  if (/^(electricity|electric|ค่าไฟ)/i.test(d)) return "Electricity";
  if (/^(water|ค่าน้ำ)/i.test(d)) return "Water";
  if (/electric|ไฟฟ้า|\bPEA\b/i.test(location)) return "Electricity";
  if (/waterworks|water supply|ประปา/i.test(location)) return "Water";
  return null;
}

const THAI_MONTHS = { "ม.ค.": 1, "ก.พ.": 2, "มี.ค.": 3, "เม.ย.": 4, "พ.ค.": 5, "มิ.ย.": 6, "ก.ค.": 7, "ส.ค.": 8, "ก.ย.": 9, "ต.ค.": 10, "พ.ย.": 11, "ธ.ค.": 12 };
const THAI_FULL = { มกราคม: 1, กุมภาพันธ์: 2, มีนาคม: 3, เมษายน: 4, พฤษภาคม: 5, มิถุนายน: 6, กรกฎาคม: 7, สิงหาคม: 8, กันยายน: 9, ตุลาคม: 10, พฤศจิกายน: 11, ธันวาคม: 12 };
const EN_MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
/** A Thai Buddhist-era year, four digits (2567) or two (67), as the Gregorian year. */
const beYear = (s) => (s.length === 2 ? 2500 + Number(s) : Number(s)) - 543;
const ok = (y, m) => (m >= 1 && m <= 12 && y >= 2020 && y <= 2030 ? `${y}-${pad(m)}` : null);

/**
 * The month a utility bill covers, read from its own words. Returns { month, source } or null.
 * Order: an English "(Jul 2024)", a Thai "ประจำเดือน 07/2567", a Thai month name and BE year, then the first meter-read date.
 */
export function utilityMonth(description) {
  let m = /\((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{4})\)/i.exec(description);
  if (m) {
    const r = ok(Number(m[2]), EN_MONTHS[m[1].toLowerCase()]);
    if (r) return { month: r, source: "written" };
  }
  m = /(?:ประจำเดือน|^electricity|^electric)[^0-9]{0,3}\s*(\d{1,2})\/(25\d{2})/i.exec(description);
  if (m) {
    const r = ok(Number(m[2]) - 543, Number(m[1]));
    if (r) return { month: r, source: "written" };
  }
  for (const [name, num] of Object.entries(THAI_MONTHS)) {
    const at = description.indexOf(name);
    if (at < 0) continue;
    const y = /^\s*(25\d{2}|\d{2})\b/.exec(description.slice(at + name.length));
    if (y) {
      const r = ok(beYear(y[1]), num);
      if (r) return { month: r, source: "written" };
    }
  }
  // A month named in full or in English followed by a year, Buddhist or Gregorian: "กันยายน 2569", "March 2568".
  for (const [name, num] of Object.entries(THAI_FULL)) {
    const y = new RegExp(name + "\\s*(25\\d{2})").exec(description);
    const r = y && ok(beYear(y[1]), num);
    if (r) return { month: r, source: "written" };
  }
  m = new RegExp("\\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.? (\\d{4})\\b", "i").exec(description);
  if (m) {
    const y = Number(m[2]);
    const r = ok(y > 2400 ? y - 543 : y, EN_MONTHS[m[1].toLowerCase()]);
    if (r) return { month: r, source: "written" };
  }
  m = /(?:read|meter read|reading)[^0-9]{0,12}(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/i.exec(description);
  if (m) {
    const y = m[3].length === 2 || Number(m[3]) > 2400 ? beYear(m[3]) : Number(m[3]);
    const r = ok(y, Number(m[2]));
    if (r) return { month: r, source: "read-date" };
  }
  return null;
}

/**
 * The shelter's own properties, found from the address text on a utility bill. NO REAL ADDRESS LIVES IN THIS PUBLIC SCRIPT (#blimp t37):
 * the patterns come from the private --places file, read by readPlaces(). `properties` is [[RegExp, property name], ...], first match wins.
 */
export function propertyOf(location, properties = []) {
  for (const [re, name] of properties) if (re.test(location)) return name;
  return null;
}

/** "/the farm/i" -> /the farm/i; a bare "the farm" -> /the farm/ (no flags). */
export function patternOf(text) {
  const m = /^\/(.*)\/([a-z]*)$/.exec(text.trim());
  return m ? new RegExp(m[1], m[2]) : new RegExp(text.trim());
}

/**
 * The private places file (gitignored, beside the shelter's own data), read BY HEADER NAME:
 *   pattern                  a regular expression for the address text, as /source/flags or bare source
 *   address-derived property the property's name (what the report and .places.csv count)
 *   place name to use        optional: the premises name to write instead (blank = the property name)
 * Rows are tried in file order. Returns { properties, places } for convert(). No path gives none; convert() then refuses a utility row.
 */
export function readPlaces(path) {
  const properties = [];
  const places = new Map();
  if (!path) return { properties, places };
  const [head, ...rest] = readCsv(path);
  const names = head.map((h) => h.trim().toLowerCase());
  const at = (n, need) => {
    const i = names.indexOf(n);
    if (i < 0 && need) throw new Error(`${path}: no "${n}" column (found: ${head.join(", ")}). The places file holds the address patterns: see readPlaces() in scripts/bills-import-convert.mjs`);
    return i;
  };
  const [cPat, cProp, cUse] = [at("pattern", true), at("address-derived property", true), at("place name to use", false)];
  for (const r of rest) {
    const pat = r[cPat]?.trim();
    const prop = r[cProp]?.trim();
    if (!pat || !prop) continue;
    properties.push([patternOf(pat), prop]);
    const use = cUse >= 0 ? r[cUse]?.trim() : "";
    if (use) places.set(prop, use);
  }
  if (!properties.length) throw new Error(`${path}: no filled rows (a pattern and a property on each)`);
  return { properties, places };
}

/** Said when a utility bill meets an empty property list, rather than silently placing nothing. */
export const NO_PLACES_FILE = "utility bills need the private --places file (pattern, address-derived property, place name to use): none was given, so no bill could be placed. Pass --places <file>, or --only general.";

// ---- writing ---------------------------------------------------------------------------------------------------------

const cell = (s) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const toCsv = (rows) => "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

function readCsv(path) {
  const decoded = decodeUtf8Csv(readFileSync(path));
  if (!decoded.ok) throw new Error(`${path}: ${decoded.reason}`);
  const parsed = parseCsv(decoded.text);
  if (!parsed.ok) throw new Error(`${path}: unterminated quote`);
  return parsed.rows;
}
/**
 * The supplier map: columns read BY HEADER NAME ("location", "supplier name", "supplier location"), never by position.
 * Returns Map<location text, { name, location }>; a row with no supplier name is left out (it stays in the note).
 * An optional "kind" column makes the SUPPLIER decide the bill kind, whatever category the row was typed under (a clinic's bills are
 * "Vet appointment", not the spreadsheet's "Meds & medical supplies"). A list kept by hand, never a match on the name: a veterinary
 * PHARMACY is not a clinic. Stopgap until supplier_kinds (0523) is read: docs/decisions/2026-12-12-bills-supplier-kind-override.md.
 */
export function readSupplierMap(path) {
  const map = new Map();
  if (!path) return map;
  const [head, ...rest] = readCsv(path);
  const idx = (n) => {
    const i = head.map((h) => h.trim().toLowerCase()).indexOf(n);
    if (i < 0) throw new Error(`${path}: no "${n}" column (found: ${head.join(", ")})`);
    return i;
  };
  const [cFound, cName, cLoc] = ["location", "supplier name", "supplier location"].map(idx);
  // Optional, so a map written before the branch columns existed still reads: the number printed on the receipt, and the district.
  const opt = (n) => head.map((h) => h.trim().toLowerCase()).indexOf(n);
  const [cCode, cSub, cKind, cDisp, cBills] = [opt("branch code"), opt("suburb"), opt("kind"), opt("disposition"), opt("bills")];
  /** The map's own "bills" column, per location text: what the map was written against, for deadMapRows(). Beside the map, not in it. */
  map.listed = new Map();
  /** supplier name (lower case) -> the kind on its first row: every spelling of one supplier must say the same. */
  const kindOf = new Map();
  for (const r of rest) {
    const name = r[cName]?.trim();
    const loc = r[cLoc]?.trim() ?? "";
    if (r[cFound] && cBills >= 0 && /^\d+$/.test(r[cBills]?.trim() ?? "")) map.listed.set(r[cFound], Number(r[cBills].trim()));
    const disposition = (cDisp >= 0 ? r[cDisp]?.trim().toLowerCase() : "") ?? "";
    if (disposition && !DISPOSITIONS.includes(disposition)) throw new Error(`${path}: "${r[cFound]}" has disposition "${disposition}"; it must be blank, ${DISPOSITIONS.join(" or ")}`);
    if (disposition && name && !isNoNameMarker(name)) throw new Error(`${path}: "${r[cFound]}" has a supplier name and disposition "${disposition}"; a named row takes no disposition`);
    if (disposition === "quarantine") {
      if (loc) throw new Error(`${path}: "${r[cFound]}" is quarantined but also has a supplier location`);
      if (r[cFound]) map.set(r[cFound], { quarantine: true });
    } else if ((name && isNoNameMarker(name)) || disposition === "no-name-on-the-receipt") {
      // The fourth disposition (a supplier AND the flag) is made impossible here: a marked row may not also carry a location.
      if (loc) throw new Error(`${path}: "${r[cFound]}" is marked ${NO_NAME_MARKER} but also has a supplier location`);
      if (r[cFound]) map.set(r[cFound], { noName: true });
    } else if (r[cFound] && name) {
      // code and suburb are carried only when filled, so a map without them reads exactly as it always did.
      const code = (cCode >= 0 ? r[cCode]?.trim() : "") ?? "";
      const suburb = (cSub >= 0 ? r[cSub]?.trim() : "") ?? "";
      const kind = (cKind >= 0 ? r[cKind]?.trim() : "") ?? "";
      const key = name.toLowerCase();
      if (kindOf.has(key) && kindOf.get(key) !== kind) throw new Error(`${path}: "${name}" has a different "kind" on different rows; fill every row of that supplier the same`);
      kindOf.set(key, kind);
      map.set(r[cFound], { name, location: loc, ...(code ? { code } : {}), ...(suburb ? { suburb } : {}), ...(kind ? { kind } : {}) });
    }
  }
  return map;
}
/**
 * THE MARKER for "someone looked, and the receipt carries no name": the supplier-name cell holds exactly this (any case, trimmed).
 * A blank cell stays "not looked at yet". Chosen over a fifth column so existing four-column maps keep working unchanged, and
 * because no real shop is called this. See docs/decisions/2026-12-11-bills-convert-dispositions.md.
 */
export const NO_NAME_MARKER = "(no name on receipt)";
/** The map's optional "disposition" column, as the filled map writes it (2026-12-11): both mean somebody looked. */
export const DISPOSITIONS = ["quarantine", "no-name-on-the-receipt"];
const isNoNameMarker = (v) => v.trim().toLowerCase() === NO_NAME_MARKER;
/** The account string the importer matches. Branch code left out on purpose: see the decision file. */
export const composeAccount = ({ name, location, code, suburb }) => (location ? branchLabel(name, location, code || null, suburb || null) : name);

const RULE_KEYS = ["when", "supplier", "bills"];
/**
 * The private supplier description rules (#blimp t41). Returns [{ location (null = any), description: RegExp, supplier, listed }].
 * Refuses a rule it cannot read rather than skipping it: a rule silently ignored leaves its bills quarantined and nobody knows why.
 */
export function readRules(path) {
  if (!path) return [];
  let list;
  try {
    list = JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
  } catch (e) {
    throw new Error(`${path}: not JSON (${e.message})`);
  }
  if (!Array.isArray(list)) throw new Error(`${path}: must be a JSON array of rules`);
  return list.map((rule, i) => {
    const at = `${path}: rule ${i + 1}`;
    if (!rule || typeof rule !== "object") throw new Error(`${at} is not an object`);
    const extra = Object.keys(rule).filter((k) => !RULE_KEYS.includes(k));
    if (extra.length) throw new Error(`${at} has ${extra.map((k) => `"${k}"`).join(", ")}; a rule holds only ${RULE_KEYS.join(", ")}`);
    const { when, supplier, bills } = rule;
    if (!when || typeof when.description !== "string" || !when.description.trim()) throw new Error(`${at}: "when" needs a "description" pattern`);
    if (when.location !== undefined && (typeof when.location !== "string" || !when.location.trim())) throw new Error(`${at}: "when.location" must be the Location text, or left out for any location`);
    if (typeof supplier !== "string" || !supplier.trim()) throw new Error(`${at}: needs a "supplier" name`);
    if (isNoNameMarker(supplier)) throw new Error(`${at}: a rule names a supplier; ${NO_NAME_MARKER} belongs in the map`);
    let description;
    try {
      description = patternOf(when.description);
    } catch (e) {
      throw new Error(`${at}: "when.description" is not a pattern (${e.message})`);
    }
    return { location: when.location?.trim() ?? null, description, supplier: supplier.trim(), listed: Number.isInteger(bills) ? bills : null };
  });
}

/**
 * Named map rows whose location text is on no row of the file, so they name nothing (#blimp t41): [{ text, listed }].
 * Checked against every row read, the held-back kind included, so --only does not make a live row look dead.
 */
export function deadMapRows(suppliers, allLocations) {
  const dead = [];
  for (const [text, m] of suppliers) if (m.name && !allLocations.has(text.trim())) dead.push({ text, listed: suppliers.listed?.get(text) ?? null });
  return dead;
}

/**
 * The VAT a receipt STATES in its description ("... + VAT 7% 74.77 = 1,144.00", "... + VAT 74.77"): the figure that follows the word,
 * with the rate skipped. A figure must carry its two decimals, so "+ VAT 7 = 1000.00" (a rate, no amount) and "VAT; paid by QR" read
 * as stating none. Returns "74.77" or null. Never computed from the amount: gross x 7/107 is only a CHECK on this (vatCheck).
 */
export function statedVat(description) {
  const m = /\bVAT\b\s*(?:\d+(?:\.\d+)?\s*%)?\s*[:=]?\s*(\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})/i.exec(description);
  return m ? m[1].replace(/,/g, "") : null;
}

/** Baht text -> whole satang, so totals add exactly. */
const satang = (amount) => Math.round(Number(amount) * 100);

export function convert(rows, { suppliers = new Map(), rules = [], places = new Map(), properties = [], only, dates = new Map() } = {}) {
  if (only !== undefined && only !== "general" && only !== "utility") throw new Error(`--only takes general or utility, not "${only}"`);
  const header = rows[0].map((h) => h.trim());
  const col = (name) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`their file has no "${name}" column`);
    return i;
  };
  const [cDate, cCat, cDesc, cLoc, cAmt] = ["Date", "Category", "Description", "Location", "Amount (THB)"].map(col);

  const out = [IMPORT_COLUMNS];
  /** Parallel to out.slice(1): the importer's file cannot carry a new column, so the flag travels beside it. */
  const noNameFlags = [];
  /** Parallel again: the VAT the receipt states for that row ("" = none), kept beside the file for the same reason. */
  const vats = [];
  /** Parallel again: the lines split out of the description ([] = stays one line). The import file has no column for them. */
  const billLines = [];
  const unplaced = [["line", "problem", "date", "category", "amount", "description", "location"]];
  /** Every emitted row whose Date is not a full day, for the undated sheet (#blimp t20). */
  const undated = [];
  /** The reconciliation (#blimp t31): a count and a satang total per pile, from the rows themselves. */
  const pile = () => ({ bills: 0, satang: 0 });
  const rec = { file: pile(), general: { named: pile(), noName: pile(), quarantined: pile(), open: pile() }, utilityUnplaced: pile(), undated: { dated: pile(), cannot: pile(), open: pile() }, undatedShape: {}, needsPerson: pile(), supplierSide: pile(), bothSides: pile() };
  const add = (pl, cents) => ((pl.bills += 1), (pl.satang += cents));
  const seenDateLines = new Set();
  const stat = { byCategory: {}, named: 0, noName: 0, untagged: 0, read: 0, dropped: 0, emitted: 0, utility: 0, general: 0, byKind: {}, byDate: {}, covers: {}, problems: {}, unplacedProperty: 0, heldBack: 0, noSupplierName: 0, kindFromSupplier: 0, totalRows: 0, supplierKinds: {}, vat: { stated: 0, agrees: 0, differs: 0, impossible: 0 }, invoice: { read: 0, ambiguous: 0, none: 0 }, split: { bills: 0, lines: 0, priced: 0, unpriced: 0, utility: 0, hist: {} } };
  const bump = (o, k) => (o[k] = (o[k] ?? 0) + 1);
  const supplierCount = new Map();
  /** Bills the MAP decided, per location text: supplierCount less the bills a description rule named first (#blimp t43). */
  const mapCount = new Map();
  /** Per rule: what it named (bills, satang), and what its description matches on any general row, for the report (#blimp t41). */
  const ruleHits = rules.map((rule) => ({ bills: 0, satang: 0, anywhere: 0, anywhereSatang: 0, listed: rule.listed }));
  const allLocations = new Set();
  const placeCount = new Map();

  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    stat.read++;
    if (r.every((c) => !c.trim())) return void stat.dropped++;
    if (r.some((c) => c.trim().toUpperCase() === "TOTAL")) return void (stat.totalRows++, stat.dropped++);
    const get = (c) => (r[c] ?? "").trim();
    if (get(cLoc)) allLocations.add(get(cLoc));
    if (only && (get(cCat) === "Bills" ? "utility" : "general") !== only) return void stat.heldBack++;
    const problem = (why) => {
      bump(stat.problems, why);
      unplaced.push([String(line), why, get(cDate), get(cCat), get(cAmt), get(cDesc), get(cLoc)]);
    };
    const amount = convertAmount(get(cAmt));
    if (!amount) return void problem("amount not a plain number"), void stat.dropped++;
    const written = convertDate(get(cDate));
    // A person's date from the undated sheet replaces the written one, but only on the row it was written for.
    const fill = dates.get(line);
    let date = written;
    let dateOutcome = written.how === "day" ? null : "open";
    if (fill) {
      seenDateLines.add(line);
      if (written.how === "day") throw new Error(`--dates: line ${line} has a full date in this file; the undated sheet is from another file`);
      if (fill.written !== get(cDate)) throw new Error(`--dates: line ${line} says the date was written "${fill.written}", this file says "${get(cDate)}"; the undated sheet is from another file`);
      if (fill.use.toLowerCase() === CANNOT_BE_DATED) dateOutcome = "cannot";
      else {
        const d = filledDate(fill.use);
        if (d.error) throw new Error(`--dates: line ${line}: ${d.error}`);
        if ((RANK[d.how] ?? 0) < (RANK[written.how] ?? 0)) throw new Error(`--dates: line ${line}: "${fill.use}" says less than the "${get(cDate)}" already written`);
        date = d;
        dateOutcome = "dated";
      }
    }
    if (date.how === "blank" || date.how === "badday" || date.how === "unknown") problem("date " + date.how);
    bump(stat.byDate, date.how);

    const category = get(cCat);
    const description = get(cDesc);
    const location = get(cLoc);
    let destination = "general";
    let kind;
    let place = "";
    let account = "";
    let covers = "";
    let noName = false;
    let quarantined = false;

    if (category === "Bills") {
      destination = "utility";
      kind = utilityKind(description, location);
      if (!kind) {
        kind = UTILITIES;
        problem("utility bill whose type (electricity or water) cannot be read");
      }
      if (!properties.length) throw new Error(NO_PLACES_FILE);
      const prop = propertyOf(location, properties);
      if (prop) {
        place = places.get(prop) ?? prop;
        placeCount.set(prop, (placeCount.get(prop) ?? 0) + 1);
      } else {
        stat.unplacedProperty++;
        problem("utility bill whose property cannot be told from its address");
      }
      const m = utilityMonth(description);
      if (m) {
        covers = m.month;
        bump(stat.covers, m.source);
      } else if (date.month) {
        covers = date.month;
        bump(stat.covers, "from the bill's own date (month not written on it)");
      } else {
        // No month written and no usable date: the importer would refuse the row (monthMissing), so say so now.
        problem("utility bill with no month to cover (nothing written, no date)");
        bump(stat.covers, "NONE");
      }
    } else {
      kind = category === "Vehicle" ? vehicleKind(description) : KIND_FOR_CATEGORY[category];
      if (!kind) return void problem(`category "${category}" is not one of their nine`), void stat.dropped++;
      if (location) {
        supplierCount.set(location, (supplierCount.get(location) ?? 0) + 1);
        // A description rule is asked before the map: it names a supplier the location text alone cannot (#blimp t41).
        const cents = amount ? satang(amount) : 0;
        let ruled = -1;
        rules.forEach((rule, k) => {
          if (!rule.description.test(description)) return;
          ruleHits[k].anywhere++;
          ruleHits[k].anywhereSatang += cents;
          if (ruled < 0 && (rule.location === null || rule.location === location)) ruled = k;
        });
        if (ruled >= 0) {
          ruleHits[ruled].bills++;
          ruleHits[ruled].satang += cents;
        } else mapCount.set(location, (mapCount.get(location) ?? 0) + 1);
        const m = ruled >= 0 ? { name: rules[ruled].supplier, location: "" } : suppliers.get(location);
        if (m?.noName) noName = true;
        else if (m?.quarantine) quarantined = true;
        else account = m ? composeAccount(m) : "";
        if (m?.kind) {
          kind = m.kind;
          stat.kindFromSupplier++;
        }
      }
      if (location && !account && !noName) stat.noSupplierName++;
    }
    if (destination === "general") stat[account ? "named" : noName ? "noName" : "untagged"]++;
    noNameFlags.push(noName && !account); // never true beside a supplier
    const said = statedVat(description);
    if (said && Number(said) > Number(amount)) stat.vat.impossible++; // more VAT than the whole bill: a typo, never written
    if (said && Number(said) <= Number(amount)) {
      stat.vat.stated++;
      const expect = vatCheck(amount);
      stat.vat[expect !== null && Math.abs(expect - Number(said)) < 0.005 ? "agrees" : "differs"]++;
    }
    vats.push(said && Number(said) <= Number(amount) ? said : "");
    const split = splitDescription(description, category, amount);
    billLines.push(split?.lines ?? []);
    if (split) {
      stat.split.bills++;
      stat.split.lines += split.lines.length;
      stat.split.priced += split.lines.filter((l) => l.amount != null).length;
      if (split.unpriced) stat.split.unpriced++;
      if (destination === "utility") stat.split.utility++; // never, by construction: the guard in the report
      bump(stat.split.hist, split.lines.length >= 6 ? "6+" : String(split.lines.length));
    }
    bump(stat.byKind, `${destination}: ${kind}`);
    stat[destination]++;
    stat.emitted++;
    bump(stat.byCategory, category);
    // Where the place or supplier could not be matched, its text is kept in the note rather than dropped: it cannot be recovered later.
    const kept = destination === "utility" ? (place ? "" : location) : account ? "" : location;
    const note = [description, kept && (destination === "utility" ? "Property: " : "Supplier: ") + kept].filter(Boolean).join(" · ");
    const inv = invoiceNumber(description);
    stat.invoice[inv.status]++;
    out.push([destination, kind, place, account, amount, date.text, covers, "", note, inv.number]);

    const cents = satang(amount);
    add(rec.file, cents);
    const supplierSide = destination === "general" ? !account && !noName : !place;
    if (destination === "general") add(rec.general[account ? "named" : noName ? "noName" : quarantined ? "quarantined" : "open"], cents);
    else if (!place) add(rec.utilityUnplaced, cents);
    if (dateOutcome) {
      add(rec.undated[dateOutcome], cents);
      bump(rec.undatedShape, written.how);
      undated.push([String(line), get(cDate), DATE_SHAPES[written.how] ?? written.how, destination, category, amount, description, location, fill?.use ?? ""]);
    }
    if (supplierSide) add(rec.supplierSide, cents);
    if (supplierSide || dateOutcome === "open") add(rec.needsPerson, cents);
    if (supplierSide && dateOutcome === "open") add(rec.bothSides, cents);
  });
  for (const line of dates.keys()) if (!seenDateLines.has(line)) throw new Error(`--dates: line ${line} is not a row this file imports; the undated sheet is from another file`);
  return { out, noNameFlags, vats, billLines, unplaced, undated, rec, stat, supplierCount, placeCount, ruleHits, deadRows: deadMapRows(suppliers, allLocations), billsOf: supplierBills(mapCount, suppliers, rules, ruleHits) };
}

// ---- what the Location column held -------------------------------------------------------------------------------------

/** Places that stand alone in the Location column; a string made only of these names a place, not a shop. */
const PLACE_WORDS = /^(chiang mai|hang dong|mae wang|san pa tong|mueang( chiang mai)?|saraphi|san kamphaeng|doi saket|mae rim|ban kat|ban waen|nam bo luang|nong khwai|don pao|mae hia|pa daet|san phak wan|lamphun|chom thong|thung sala|nong kaeo|suthep|nong hoi|chai sathan|thailand|(?:chiang mai )?\d{5})$/i;
/** Wording the person typing used when the photograph itself defeated them. Where a shop is named and only its BRANCH is faded, the shop is known, so that is excluded in classifyLocation. */
const UNREADABLE = /illegible|unreadable|blacked out|not legible|faded|highlight|cut off|not in frame/i;
/**
 * What a non-utility bill's Location text is. "shop" = anything else.
 *  unreadable: the receipt defeated whoever typed it (the shop's name is illegible or blacked out): NOT their mistake
 *  address:    starts with a house number, so a street address stands where a shop's name should
 *  place:      only town / district names, no shop
 */
export function classifyLocation(text) {
  const t = text.trim();
  if (UNREADABLE.test(t) && !/(branch|company|head office) name faded/i.test(t)) return "unreadable";
  if (/^\d+([/-]\d+)*[ ,]/.test(t)) return "address";
  const parts = t.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length && parts.every((p) => PLACE_WORDS.test(p))) return "place";
  return "shop";
}

/** What a review row is called when the map answered with a disposition, not a supplier (#blimp t43). */
export const DISPOSITION_LABEL = { quarantine: "(quarantined)", noName: NO_NAME_MARKER };
/**
 * Bills per filled supplier-map entry, and per description rule, for the review sheets. A quarantined or no-name entry has no
 * supplier name, so it is LABELLED by its disposition (#blimp t43): one row each, so the sheet still accounts for every bill, and
 * never one nameless supplier holding both. A rule's bills are written as "<location> (description rule)".
 */
function supplierBills(mapCount, suppliers, rules = [], ruleHits = []) {
  const rows = [];
  for (const [text, n] of mapCount) {
    const m = suppliers.get(text);
    if (!m) continue;
    const disposition = m.quarantine ? "quarantine" : m.noName ? "noName" : null;
    if (disposition) rows.push({ text, bills: n, name: DISPOSITION_LABEL[disposition], location: "", code: "", suburb: "", disposition });
    else rows.push({ text, bills: n, name: m.name, location: m.location, code: m.code ?? "", suburb: m.suburb ?? "" });
  }
  rules.forEach((rule, k) => {
    if (ruleHits[k]?.bills) rows.push({ text: `${rule.location ?? "any location"} (description rule)`, bills: ruleHits[k].bills, name: rule.supplier, location: "", code: "", suburb: "" });
  });
  return rows;
}

/**
 * The two review lists, from the filled map. Suppliers = distinct supplier names; locations = distinct (name, location) pairs.
 * "written as" lists every original string folded into the row: a merge he cannot see is a merge he cannot check.
 * Both sorted by bills, biggest first (ties by name, so every run gives the same file).
 */
export function reviewSheets(rows) {
  const pairs = new Map();
  for (const r of rows) {
    // A receipt's branch code is the branch's identity: two codes under one name are two shops, whatever the location text says.
    const key = JSON.stringify([r.name, r.location, r.code ?? ""]);
    const p = pairs.get(key) ?? { name: r.name, location: r.location, code: r.code ?? "", suburb: r.suburb ?? "", ...(r.disposition ? { disposition: r.disposition } : {}), bills: 0, writtenAs: [], commonest: 0 };
    p.bills += r.bills;
    p.writtenAs.push(r.text);
    p.commonest = Math.max(p.commonest, r.bills);
    pairs.set(key, p);
  }
  // A disposition row is not a supplier: it sorts after every real one, so the suppliers to check come first.
  const order = (a, b) => !!a.disposition - !!b.disposition || b.bills - a.bills || a.name.localeCompare(b.name);
  const locations = [...pairs.values()].sort((a, b) => order(a, b) || a.location.localeCompare(b.location));
  const sup = new Map();
  for (const p of locations) {
    const s = sup.get(p.name) ?? { name: p.name, ...(p.disposition ? { disposition: p.disposition } : {}), bills: 0, spellings: 0, locations: 0, respelt: false, offSpelling: 0 };
    s.bills += p.bills;
    s.spellings += p.writtenAs.length;
    s.locations += 1;
    // One BRANCH written two ways is a respelling. Two branches written one way each is two places, not a mistake (#blimp t21).
    if (p.writtenAs.length > 1) s.respelt = true;
    // Bills written other than the branch's commonest way: the ones a person had to recognise as the same shop.
    s.offSpelling += p.bills - p.commonest;
    sup.set(p.name, s);
  }
  return {
    suppliers: [...sup.values()].sort(order),
    locations: locations.map(({ commonest, ...p }) => ({ ...p, account: p.disposition ? "" : composeAccount(p), writtenAs: [...p.writtenAs].sort() })),
  };
}

async function writeReview(path, review) {
  // Deliberately plain: no autoFilter (Excel refused one as corrupt, see make-backlog-sheet.mjs), no whole-row styling.
  const wb = new ExcelJS.Workbook();
  const s1 = wb.addWorksheet("Suppliers");
  s1.addRow(["supplier name", "bills", "spellings", "locations"]);
  for (const s of review.suppliers) s1.addRow([s.name, s.bills, s.spellings, s.locations]);
  [44, 8, 11, 11].forEach((w, i) => (s1.getColumn(i + 1).width = w));
  s1.getRow(1).font = { bold: true };
  const s2 = wb.addWorksheet("Supplier locations");
  s2.addRow(["supplier name", "supplier location", "bills", "account label", "written as"]);
  for (const l of review.locations) s2.addRow([l.name, l.location, l.bills, l.account, l.writtenAs.join("\n")]);
  [36, 30, 8, 52, 80].forEach((w, i) => (s2.getColumn(i + 1).width = w));
  s2.getRow(1).font = { bold: true };
  for (let r = 2; r <= review.locations.length + 1; r++) s2.getRow(r).getCell(5).alignment = { vertical: "top", wrapText: true };
  await wb.xlsx.writeFile(path);
}

/**
 * Their category names that our own kind list spells differently, so OUR routing has to translate them (decision
 * 2026-12-11-bills-import-preview-and-image-join): "Vehicle" is a heading on the shelter's list that holds no bills, and the
 * shelter's list capitalises "Police Protection". Not the categorisers' doing, so the tally counts them under "not your fault".
 */
export const CATEGORIES_WE_TRANSLATE = ["Vehicle", "Police protection"];

/**
 * The corrections tally, counts only. Two groups, because a faded receipt is not somebody's mistake.
 * The undated line counts from rec.undatedShape, the same tally reconciliationLines() prints, so the two cannot disagree.
 */
export function tallyLines(stat, review, supplierCount, rec) {
  const texts = (kind) => [...supplierCount].filter(([t]) => classifyLocation(t) === kind);
  const bills = (kind) => texts(kind).reduce((n, [, c]) => n + c, 0);
  const unwritten = (stat.covers["from the bill's own date (month not written on it)"] ?? 0) + (stat.covers.NONE ?? 0);
  const shapes = Object.entries(rec.undatedShape).sort((a, b) => b[1] - a[1]);
  const undated = shapes.reduce((n, [, c]) => n + c, 0);
  // A quarantined or no-name map entry has no supplier name: its texts are not one shop spelt many ways.
  const respelt = review.suppliers.filter((s) => s.respelt && s.name && !s.disposition);
  const translated = CATEGORIES_WE_TRANSLATE.map((c) => [c, stat.byCategory[c] ?? 0]);
  return [
    "",
    "Tally of what had to be fixed (counts only)",
    "",
    "Could have been done differently:",
    review.suppliers.length
      ? `  shops written more than one way: ${respelt.length} shops; ${respelt.reduce((n, s) => n + s.offSpelling, 0)} bills written other than the commonest way, of ${respelt.reduce((n, s) => n + s.bills, 0)} bills at those shops (read from the filled supplier map)`
      : "  shops written more than one way: not counted until the supplier map is filled and passed back with --suppliers",
    `  Location holds a place, not a shop: ${bills("place")} bills (${texts("place").length} texts)`,
    `  Location holds an address, not a shop: ${bills("address")} bills (${texts("address").length} texts)`,
    `  rows with no full date: ${undated} of ${stat.emitted}`,
    ...shapes.map(([k, n]) => `    ${DATE_SHAPES[k] ?? k}: ${n}`),
    `  utility bills with the month unwritten: ${unwritten} of ${stat.utility}`,
    `  TOTAL row left in the data: ${stat.totalRows}`,
    "",
    "The receipt made it impossible, or the fault is ours:",
    `  shop's name unreadable on the photograph: ${bills("unreadable")} bills`,
    `  utility address that cannot be placed: ${stat.unplacedProperty} bills`,
    `  category names our kind list spells differently, translated by us: ${translated.map(([c, n]) => `"${c}" ${n}`).join(", ")} (${translated.reduce((n, [, c]) => n + c, 0)} bills)`,
  ];
}

/**
 * What the description rules matched and which named map rows name nothing (#blimp t41). Counts and totals only: no supplier,
 * location or description is printed, so this is safe to quote.
 */
export function mapCheckLines(ruleHits, deadRows) {
  const lines = ["", "Supplier description rules and the map (counts only)", ""];
  if (!ruleHits.length) lines.push("  description rules: none given (--rules)");
  ruleHits.forEach((h, k) => {
    lines.push(`  rule ${k + 1}: named ${h.bills} general bills, ${baht(h.satang)} THB, at its location${h.listed != null ? `; the rules file says ${h.listed}` : ""}`);
    lines.push(`    its description pattern matches ${h.anywhere} general bills, ${baht(h.anywhereSatang)} THB, at any location`);
  });
  if (!deadRows.length) lines.push("  named map rows whose location is on no row of this file: none");
  else {
    const listed = deadRows.reduce((n, d) => n + (d.listed ?? 0), 0);
    lines.push(`  WARNING: named map rows whose location is on no row of this file: ${deadRows.length} (${listed} bills by the map's own count). They name nothing; correct or delete them in the map.`);
  }
  return lines;
}

/** The undated sheet's header: the first eight are the row as written, the last is the person's. */
export const UNDATED_HEADER = ["line", "date as written", "shape", "destination", "category", "amount", "description", "location", "date to use"];

const baht = (cents) => (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const share = (part, whole) => (whole ? ((100 * part) / whole).toFixed(1) : "0.0") + "%";

/**
 * Which rows can go in unattended and which need a person (#blimp t31), counts and totals only: safe to quote.
 * "Needs a person" = a general bill with no supplier and no no-name mark (quarantined or still open), a utility bill with no
 * property, or a row with no full date nobody has looked at. A row on both sides is counted once in the total.
 */
export function reconciliationLines(rec) {
  const g = rec.general;
  const generalBills = g.named.bills + g.noName.bills + g.quarantined.bills + g.open.bills;
  const f = rec.file;
  const row = (label, pl) => `  ${label}: ${pl.bills} bills (${share(pl.bills, f.bills)} of the file), ${baht(pl.satang)} THB (${share(pl.satang, f.satang)} of the file)`;
  const u = rec.undated;
  const undatedAll = { bills: u.dated.bills + u.cannot.bills + u.open.bills, satang: u.dated.satang + u.cannot.satang + u.open.satang };
  return [
    "",
    "Reconciliation: what goes in unattended and what needs a person (counts and totals only)",
    "",
    `the file: ${f.bills} bills, ${baht(f.satang)} THB`,
    "",
    `General bills: ${generalBills}`,
    row("named (a supplier from the map or a description rule)", g.named),
    row("no name on the receipt (looked at; settled, out of the queue)", g.noName),
    row("quarantined (looked at; a person tags it in the queue)", g.quarantined),
    row("still open (no answer in the map yet)", g.open),
    row("quarantine ceiling (quarantined + still open)", { bills: g.quarantined.bills + g.open.bills, satang: g.quarantined.satang + g.open.satang }),
    "",
    "Utility bills:",
    row("whose property cannot be told from the address", rec.utilityUnplaced),
    "",
    `Rows with no full date: ${undatedAll.bills} bills, ${baht(undatedAll.satang)} THB; by shape ${JSON.stringify(Object.fromEntries(Object.entries(rec.undatedShape).map(([k, n]) => [DATE_SHAPES[k] ?? k, n])))}`,
    row("dated by a person from the undated sheet", u.dated),
    row("looked at, cannot be dated (imports at the precision written)", u.cannot),
    row("not looked at yet (imports at the precision written)", u.open),
    "",
    row("needing a person for the supplier or property (quarantined + still open + utility unplaced)", rec.supplierSide),
    row("NEEDING A PERSON, whole file (that, plus undated rows not looked at; a row on both counted once)", rec.needsPerson),
    `  of which on both sides: ${rec.bothSides.bills} bills, ${baht(rec.bothSides.satang)} THB`,
  ];
}

// ---- main ------------------------------------------------------------------------------------------------------------

if (process.argv[1]?.endsWith("bills-import-convert.mjs")) {
  const args = process.argv.slice(2);
  const flag = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const files = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
  const onlyArg = flag("--only");
  if (files.length !== 2 || (onlyArg !== undefined && onlyArg !== "general" && onlyArg !== "utility")) {
    console.error("usage: node scripts/bills-import-convert.mjs <their.csv> <out.csv> [--suppliers map.csv] [--rules rules.json] [--places map.csv] [--dates undated.csv] [--only general|utility]");
    process.exitCode = 2;
  } else {
  const [input, output] = files;
  const only = onlyArg;
  let r;
  try {
    const rules = readRules(flag("--rules"));
    r = convert(readCsv(input), { suppliers: readSupplierMap(flag("--suppliers")), rules, ...readPlaces(flag("--places")), only, dates: readDates(flag("--dates")) });
  } catch (e) {
    console.error(String(e.message ?? e));
    process.exitCode = 2;
  }
  if (r) {
  writeFileSync(output, toCsv(r.out));
  writeFileSync(output + ".no-name.csv", toCsv([["row", "no_name_on_receipt"], ...r.noNameFlags.map((f, i) => [String(i + 2), f ? "true" : "false"])]));
  writeFileSync(output + ".lines.csv", toCsv([["row", "position", "description", "amount", "kind"], ...r.billLines.flatMap((ls, i) => ls.map((l, j) => [String(i + 2), String(j + 1), l.description, l.amount == null ? "" : l.amount.toFixed(2), l.kind ?? ""]))]));
  writeFileSync(output + ".vat.csv", toCsv([["row", "vat_amount"], ...r.vats.map((v, i) => [String(i + 2), v])]));
  writeFileSync(output + ".unplaced.csv", toCsv(r.unplaced));
  writeFileSync(output + ".undated.csv", toCsv([UNDATED_HEADER, ...r.undated]));
  writeFileSync(output + ".suppliers.csv", toCsv([["location", "bills", "supplier name", "supplier location", "branch code", "suburb"], ...[...r.supplierCount].sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, String(n), "", "", "", ""])]));
  writeFileSync(output + ".places.csv", toCsv([["address-derived property", "bills", "place name to use"], ...[...r.placeCount].sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, String(n), ""])]));
  const review = reviewSheets(r.billsOf);
  await writeReview(output + ".review.xlsx", review);
  const s = r.stat;
  const lines = [
    `rows read: ${s.read}; dropped (TOTAL, blank, bad amount): ${s.dropped}; emitted: ${s.emitted} (${s.utility} utility, ${s.general} general)${only ? `; --only ${only}: ${s.heldBack} rows of the other kind held back` : ""}`,
    "by kind: " + JSON.stringify(s.byKind, null, 1),
    "dates: " + JSON.stringify(s.byDate),
    "utility months: " + JSON.stringify(s.covers),
    `utility bills with no property: ${s.unplacedProperty}`,
    `general bills: ${s.named} named (${r.ruleHits.reduce((n, h) => n + h.bills, 0)} of them by a description rule), ${s.noName} flagged no-name-on-receipt, ${s.untagged} untagged (no supplier; quarantined or not looked at yet, split below)`,
    `non-utility bills whose kind came from the supplier map's "kind" column: ${s.kindFromSupplier}`,
    `non-utility bills with a supplier text and no supplier name yet: ${s.noSupplierName} (${r.supplierCount.size} distinct texts)`,
    `VAT the receipts state: ${s.vat.stated} rows (${s.vat.agrees} agree with gross x 7/107 to the satang, ${s.vat.differs} differ and are written as stated; ${s.vat.impossible} state more than the bill and are left out)`,
    `bills split into lines from their description: ${s.split.bills} (${s.split.lines} lines, ${s.split.priced} with an amount; ${s.split.unpriced} bills whose item figures came to more than the bill, so their lines carry none; utility bills split: ${s.split.utility})`,
    `invoice numbers read out of descriptions: ${s.invoice.read} bills; ${s.invoice.ambiguous} ambiguous (two different numbers, left blank); ${s.invoice.none} with none stated (counts only)`,
    "lines per split bill: " + JSON.stringify(s.split.hist),
    "problems: " + JSON.stringify(s.problems, null, 1),
    ...tallyLines(s, review, r.supplierCount, r.rec),
    ...reconciliationLines(r.rec),
    ...mapCheckLines(r.ruleHits, r.deadRows),
  ];
  writeFileSync(output + ".report.txt", lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  }
}
}
