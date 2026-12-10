#!/usr/bin/env node
/**
 * Turn the shelter's hand-kept receipts spreadsheet into the file Bills -> Import accepts (#bcats, #blimp).
 *
 *   node scripts/bills-import-convert.mjs <their.csv> <out.csv> [--suppliers map.csv] [--places map.csv]
 *
 * Reads one file, writes files next to <out.csv>, touches no database. Re-runnable: the same input always gives the same output.
 * Their six columns (Date, Date (Thai BE), Category, Description, Location, Amount (THB)) become the importer's nine
 * (destination, kind, place, account, amount, date, covers_month, photo_filename, description).
 *
 * What it writes, all beside <out.csv>:
 *   <out>                  the import file
 *   <out>.report.txt       counts only, safe to quote
 *   <out>.unplaced.csv     every row it could not place, and why (real data: stays in .local/)
 *   <out>.suppliers.csv    each distinct Location on a non-utility bill, with its count and the account name to use
 *                          (blank = none yet); fill the last column, pass the file back with --suppliers, and re-run
 *   <out>.places.csv       each own-property address found on a utility bill, with its count and the place name to use
 *                          (blank = the address itself); same round trip with --places
 *
 * THE DATA IS FINANCIAL AND THE REPO IS PUBLIC: nothing here prints a supplier, an amount or a description to the console.
 * docs/decisions/2026-12-11-bills-import-file-conversion.md records the mapping and why.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { decodeUtf8Csv, parseCsv } from "../src/lib/csv-read.ts";

const IMPORT_COLUMNS = ["destination", "kind", "place", "account", "amount", "date", "covers_month", "photo_filename", "description"];

/** Their category -> the kind's LABEL in Bills -> Settings. Exact labels: the importer matches names exactly. */
export const KIND_FOR_CATEGORY = {
  "Food supplies": "Food",
  "Meds & medical supplies": "Medicine",
  "Building & hardware": "Materials and equipment",
  "General supplies": "Materials and equipment",
  Fuel: "Fuel",
  Vehicle: "Vehicle",
  "Police protection": "Police protection",
  Unclassified: "Other",
};
/** Kinds the file needs that the shelter did not have on 2026-12-10 (production list read from Bills -> Settings). */
export const KINDS_TO_ADD = ["Fuel", "Vehicle", "Police protection", "Other"];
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

/** The shelter's own properties, found from the address text on a utility bill. Names are placeholders: the Director names them. */
const PROPERTIES = [
  [/125\/30/, "125/30 Moo 12, Pa Daet"],
  [/125\/9\b/, "125/9 Moo 12, Pa Daet"],
  [/\b40 (?:Moo|M\.) ?5|Nam Bo Luang/i, "40 Moo 5, Nam Bo Luang"],
  [/Huai Kaeo/i, "Ban Huai Kaeo"],
  [/Don Pao|dog farm|\bMoo 1,|\bM\.1 /i, "Don Pao, Mae Wang"],
  [/Nong Ha/i, "Ban Nong Ha"],
];
export function propertyOf(location) {
  for (const [re, name] of PROPERTIES) if (re.test(location)) return name;
  return null;
}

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
/** A map file: any number of columns, the first is the text found, the last is what to use. Blank = leave as is. */
function readMap(path) {
  const map = new Map();
  if (!path) return map;
  for (const r of readCsv(path).slice(1)) if (r[0] && r[r.length - 1]?.trim()) map.set(r[0], r[r.length - 1].trim());
  return map;
}

export function convert(rows, { suppliers = new Map(), places = new Map() } = {}) {
  const header = rows[0].map((h) => h.trim());
  const col = (name) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`their file has no "${name}" column`);
    return i;
  };
  const [cDate, cCat, cDesc, cLoc, cAmt] = ["Date", "Category", "Description", "Location", "Amount (THB)"].map(col);

  const out = [IMPORT_COLUMNS];
  const unplaced = [["line", "problem", "date", "category", "amount", "description", "location"]];
  const stat = { read: 0, dropped: 0, emitted: 0, utility: 0, general: 0, byKind: {}, byDate: {}, covers: {}, problems: {}, unplacedProperty: 0, noSupplierName: 0 };
  const bump = (o, k) => (o[k] = (o[k] ?? 0) + 1);
  const supplierCount = new Map();
  const placeCount = new Map();

  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    stat.read++;
    if (r.every((c) => !c.trim())) return void stat.dropped++;
    if (r.some((c) => c.trim().toUpperCase() === "TOTAL")) return void stat.dropped++;
    const get = (c) => (r[c] ?? "").trim();
    const problem = (why) => {
      bump(stat.problems, why);
      unplaced.push([String(line), why, get(cDate), get(cCat), get(cAmt), get(cDesc), get(cLoc)]);
    };
    const amount = convertAmount(get(cAmt));
    if (!amount) return void problem("amount not a plain number"), void stat.dropped++;
    const date = convertDate(get(cDate));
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

    if (category === "Bills") {
      destination = "utility";
      kind = utilityKind(description, location);
      if (!kind) {
        kind = UTILITIES;
        problem("utility bill whose type (electricity or water) cannot be read");
      }
      const prop = propertyOf(location);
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
      kind = KIND_FOR_CATEGORY[category];
      if (!kind) return void problem(`category "${category}" is not one of their nine`), void stat.dropped++;
      if (location) {
        supplierCount.set(location, (supplierCount.get(location) ?? 0) + 1);
        account = suppliers.get(location) ?? "";
      }
      if (location && !account) stat.noSupplierName++;
    }
    bump(stat.byKind, `${destination}: ${kind}`);
    stat[destination]++;
    stat.emitted++;
    // Where the place or supplier could not be matched, its text is kept in the note rather than dropped: it cannot be recovered later.
    const kept = destination === "utility" ? (place ? "" : location) : account ? "" : location;
    const note = [description, kept && (destination === "utility" ? "Property: " : "Supplier: ") + kept].filter(Boolean).join(" · ");
    out.push([destination, kind, place, account, amount, date.text, covers, "", note]);
  });
  return { out, unplaced, stat, supplierCount, placeCount };
}

// ---- main ------------------------------------------------------------------------------------------------------------

if (process.argv[1]?.endsWith("bills-import-convert.mjs")) {
  const args = process.argv.slice(2);
  const flag = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const files = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
  if (files.length !== 2) {
    console.error("usage: node scripts/bills-import-convert.mjs <their.csv> <out.csv> [--suppliers map.csv] [--places map.csv]");
    process.exitCode = 2;
  } else {
  const [input, output] = files;
  const r = convert(readCsv(input), { suppliers: readMap(flag("--suppliers")), places: readMap(flag("--places")) });
  writeFileSync(output, toCsv(r.out));
  writeFileSync(output + ".unplaced.csv", toCsv(r.unplaced));
  writeFileSync(output + ".suppliers.csv", toCsv([["location", "bills", "account name to use"], ...[...r.supplierCount].sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, String(n), ""])]));
  writeFileSync(output + ".places.csv", toCsv([["address-derived property", "bills", "place name to use"], ...[...r.placeCount].sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, String(n), ""])]));
  const s = r.stat;
  const lines = [
    `rows read: ${s.read}; dropped (TOTAL, blank, bad amount): ${s.dropped}; emitted: ${s.emitted} (${s.utility} utility, ${s.general} general)`,
    "by kind: " + JSON.stringify(s.byKind, null, 1),
    "dates: " + JSON.stringify(s.byDate),
    "utility months: " + JSON.stringify(s.covers),
    `utility bills with no property: ${s.unplacedProperty}`,
    `non-utility bills with a supplier text and no account name yet: ${s.noSupplierName} (${r.supplierCount.size} distinct texts)`,
    "problems: " + JSON.stringify(s.problems, null, 1),
  ];
  writeFileSync(output + ".report.txt", lines.join("\n") + "\n");
  console.log(lines.join("\n"));
}
}
