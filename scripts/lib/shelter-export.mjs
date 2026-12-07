// The pure half of the per-shelter export (#sxyw3): which rows of which tables belong to one shelter, in what
// order they load, and the SQL that reads and writes them. No network and no files, so
// scripts/check-shelter-export.mjs can assert it against a fixture. docs/decisions/2026-11-17-per-shelter-export.md.

import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

const IDENT = /^[a-z_][a-z0-9_]*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const q = (name) => {
  if (!IDENT.test(name)) throw new Error(`unsafe identifier ${JSON.stringify(name)}`);
  return `public.${name}`;
};

/**
 * How a table WITHOUT shelter_id is exported. Every one must be named in the registry's `exportTreatment`:
 *   all      every row (a lookup list, the card catalogue, schema metadata: the installation's, identical for all)
 *   own-row  only the named shelter's row (`shelters`)
 *   none     left out (installation monitoring: nothing a shelter owns)
 */
export const TREATMENTS = ["all", "own-row", "none"];

/** @param catalog {tables:[{name, scoped, columns:[{name}]}], fks:[{child, parent}]}  @param registry the parsed registry */
export function planTables(catalog, registry) {
  const treat = registry.exportTreatment ?? {};
  const problems = [];
  const tables = [];
  for (const t of catalog.tables) {
    if (t.scoped) {
      tables.push({ name: t.name, kind: "scoped", columns: t.columns });
    } else {
      const how = treat[t.name];
      if (!TREATMENTS.includes(how)) {
        problems.push(`${t.name}: no shelter_id and no exportTreatment (all | own-row | none) in the registry`);
        continue;
      }
      if (how !== "none") tables.push({ name: t.name, kind: how, columns: t.columns });
    }
  }
  for (const name of Object.keys(treat)) {
    if (!catalog.tables.some((t) => t.name === name && !t.scoped)) problems.push(`${name}: exportTreatment names a table that is not an unscoped table`);
  }
  const { order, cyclic } = loadOrder(tables.map((t) => t.name), catalog.fks);
  const byName = new Map(tables.map((t) => [t.name, t]));
  return { tables: order.map((n) => byName.get(n)), cyclic, problems };
}

/** Parents before children; tables in or behind a cycle come back in `cyclic`, last, and load under replica role. */
export function loadOrder(names, fks) {
  const set = new Set(names);
  const parents = new Map(names.map((n) => [n, new Set()]));
  for (const { child, parent } of fks) {
    if (child !== parent && set.has(child) && set.has(parent)) parents.get(child).add(parent);
  }
  const done = new Set();
  const order = [];
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const n of [...names].sort()) {
      if (done.has(n)) continue;
      if ([...parents.get(n)].every((p) => done.has(p))) { done.add(n); order.push(n); progressed = true; }
    }
  }
  const cyclic = names.filter((n) => !done.has(n)).sort();
  return { order: [...order, ...cyclic], cyclic };
}

/** The read for one table. The filter is built here and nowhere else: check-shelter-export.mjs holds it to that. */
export function selectSql(table, shelterId) {
  if (!UUID.test(shelterId)) throw new Error("shelter id is not a uuid");
  const cols = table.columns.map((c) => `"${c.name}"`).join(", ");
  const where = table.kind === "scoped" ? `shelter_id = '${shelterId}'`
    : table.kind === "own-row" ? `id = '${shelterId}'`
    : "true";
  return {
    where,
    count: `select count(*)::int as n from ${q(table.name)} where ${where}`,
    page: (offset, limit) =>
      `select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) as rows from (select ${cols} from ${q(table.name)} where ${where} order by ctid offset ${offset} limit ${limit}) r`,
  };
}

// A NULL shelter_id is deliberate in these two and means "the platform front door", which belongs to no shelter: 0448
// (shelter_hosts: the platform's own host) and 0450 (write_requests: a write made on the front door, such as a product
// administrator's console press). Such rows are no shelter's, so they are neither exported nor a reason to refuse; every other
// scoped table still refuses a null. #sndpt found the export refusing on any database that holds a platform host.
export const PLATFORM_NULL_TABLES = ["shelter_hosts", "write_requests"];

// 0476: a translation of the platform's own words belongs to no shelter. Only THOSE rows are excused; the table's constraint
// allows a null for nothing else, and any other null translation still refuses.
const NULL_EXCEPT = { translations: " and table_name <> 'platform_content'" };

/** Rows that carry no shelter at all: refuse rather than drop (loses data) or include (leaks). */
export function nullRowsSql(tables) {
  return tables.filter((t) => t.kind === "scoped" && !PLATFORM_NULL_TABLES.includes(t.name))
    .map((t) => `select '${t.name}' as t, count(*)::int as n from ${q(t.name)} where shelter_id is null${NULL_EXCEPT[t.name] ?? ""}`).join("\nunion all\n");
}

/** One insert per page of rows; jsonb_populate_recordset keeps every column's own type. */
export function insertSql(table, rows, tag) {
  if (!rows.length) return "";
  const json = JSON.stringify(rows);
  if (json.includes(`$${tag}$`)) throw new Error("dollar-quote tag collides with the data");
  const cols = table.columns.map((c) => `"${c.name}"`).join(", ");
  return `insert into ${q(table.name)} (${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::${q(table.name)}, $${tag}$${json}$${tag}$::jsonb);\n`;
}

// ---------------------------------------------------------------------------------------------------------------------
// THE READABLE COPY (#offbd, docs/decisions/2026-11-30-offboarding-a-shelter.md). The same rows the SQL export read, laid out
// for a person: one CSV per table that holds the shelter's own records, and a README.txt, in one zip. Built from the rows the
// CLI already read with selectSql's filter, so the two copies cannot disagree and no second filter exists. Pure: node:zlib only.

/** Tables left out of the readable copy entirely: stored secrets, useless to a person and not to be handed round in a spreadsheet. */
export const READABLE_LEFT_OUT = {
  shelter_drive_credentials: "the stored Google Drive connection (encrypted secrets); your files are in your own Drive",
  shelter_calendar_credentials: "the stored Google Calendar connection (encrypted secrets); your calendar is your own",
};
/** Columns left out of every table: encrypted values and secrets. */
export const SECRET_COLUMN = /(_enc$|secret|_token$|token_hash|password)/i;

/** Which tables and columns go into the readable copy. Installation-wide lists (kind "all") are the same for every shelter. */
export function readablePlan(tables) {
  const include = [];
  const leftOut = [];
  for (const t of tables) {
    if (t.kind === "all") { leftOut.push({ table: t.name, why: "an installation-wide list, the same for every shelter" }); continue; }
    if (READABLE_LEFT_OUT[t.name]) { leftOut.push({ table: t.name, why: READABLE_LEFT_OUT[t.name] }); continue; }
    const columns = t.columns.filter((c) => !SECRET_COLUMN.test(c.name));
    const dropped = t.columns.filter((c) => SECRET_COLUMN.test(c.name)).map((c) => c.name);
    include.push({ name: t.name, kind: t.kind, columns, dropped });
  }
  return { include, leftOut };
}

/** How many of these rows are NOT the shelter's own (a scoped row's shelter_id, or the shelters row's id). Must be 0. */
export function foreignRows(table, rows, shelterId) {
  const col = table.kind === "own-row" ? "id" : table.kind === "scoped" ? "shelter_id" : null;
  if (!col) return 0;
  return rows.filter((r) => r[col] !== shelterId).length;
}

const cell = (v) => {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** RFC 4180 CSV with a UTF-8 byte-order mark, so Excel opens Thai text correctly. */
export function toCsv(columns, rows) {
  const lines = [columns.map((c) => cell(c.name)).join(",")];
  for (const r of rows) lines.push(columns.map((c) => cell(r[c.name])).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}

/** The inverse, for the proof: { header, rows }, every value as text ("" for empty). */
export function parseCsv(text) {
  const s = text.startsWith("﻿") ? text.slice(1) : text;
  const out = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\r" && s[i + 1] === "\n") { row.push(field); out.push(row); row = []; field = ""; i++; }
    else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); out.push(row); }
  const [header = [], ...rows] = out;
  return { header, rows };
}

/** The README.txt at the top of the zip: what this is, what each file holds, and what was left out and why. */
export function readmeText({ shelter, envName, at, files, leftOut }) {
  const total = files.reduce((a, f) => a + f.rows, 0);
  return [
    `Records of ${shelter.name ?? shelter.key} (${shelter.key})`,
    `Exported ${at} from ${envName}.`,
    "",
    "One spreadsheet (CSV) per kind of record. Open any of them in Excel, Google Sheets or LibreOffice.",
    "The first row of each is the column names. Links between files use the id columns (for example a",
    "weight's resident_id is the id of a row in residents.csv).",
    "",
    "Your photos and receipts are not in here because they are already yours: they are filed in your own",
    "Google Drive. The sign-in accounts of your staff are not in here either.",
    "",
    `Files (${files.length}, ${total} rows):`,
    ...files.map((f) => `  ${f.file.padEnd(48)} ${String(f.rows).padStart(7)} rows${f.dropped.length ? `   (left out: ${f.dropped.join(", ")})` : ""}`),
    "",
    "Left out on purpose:",
    ...leftOut.map((l) => `  ${l.table}: ${l.why}`),
    "  any table with no rows for you: there is nothing to show",
    "  columns holding encrypted values or secrets (named above, per file)",
    "",
    "A second file, the .sql one, holds the same records for loading into a database.",
    "",
  ].join("\r\n");
}

// A minimal zip writer and reader (deflate, no zip64): a handover is a few MB of text, far below zip's 4 GB limits.

/** @param files [{ name, data: Buffer }]  @returns Buffer */
export function zipFiles(files) {
  const local = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const comp = deflateRawSync(f.data);
    const crc = crc32(f.data) >>> 0;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(0, 10); h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(f.data.length, 22);
    h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    local.push(h, name, comp);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(0, 12); c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(f.data.length, 24);
    c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, name);
    offset += h.length + name.length + comp.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}

/** Reads back what zipFiles wrote, checking each file's checksum. @returns [{ name, data: Buffer }] */
export function unzipFiles(buf) {
  const endAt = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (endAt < 0) throw new Error("not a zip: no end record");
  const n = buf.readUInt16LE(endAt + 10);
  let p = buf.readUInt32LE(endAt + 16);
  const out = [];
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("zip central directory is damaged");
    const crc = buf.readUInt32LE(p + 16), clen = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28);
    const elen = buf.readUInt16LE(p + 30), klen = buf.readUInt16LE(p + 32), at = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nlen).toString("utf8");
    const lstart = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    const data = inflateRawSync(buf.subarray(lstart, lstart + clen));
    if ((crc32(data) >>> 0) !== crc) throw new Error(`${name}: checksum does not match`);
    out.push({ name, data });
    p += 46 + nlen + elen + klen;
  }
  return out;
}

/** Why --plain-for-request (the one unencrypted mode) may not run with these arguments, or null. The database is asked separately. */
export function plainRefusal({ requestId, outDir, prove, readable }) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId ?? "")) return "--plain-for-request needs the id of an export request.";
  if (prove) return "--plain-for-request cannot be used with --prove.";
  if (!outDir || !readable) return "--plain-for-request needs --out and --readable.";
  return null;
}
