// exit-ok: a plain read-only report; exits non-zero only to say the sheet would not load clean
// Read-only check of the bill-splitting workbook: what would NOT survive a load (#blimp t51). Touches no database and writes nothing.
//   node scripts/check-bills-sheet.mjs <workbook.xlsx> [--import <converted.csv>] [--kinds <cost-types.txt>] [--residents <codes.txt>]
//                                      [--sheet "Line items"] [--kind-col kind] [--resident-col "resident code"]
// --import     the converter's import file the sheet was made from: its line numbers are the bill ids, so a bill that matches none, or a
//              total that differs, is found. Without it those two cannot be answered, and the report says so.
// --kinds      the cost type list (bill-cost-types.txt on the Desktop): a kind name matching none is found.
// --residents  a plain list of resident codes that exist, one per line. Without it a resident code is checked for its shape only.
// Prints COUNTS, column names and sheet row numbers: no supplier, description or single bill's figure (the data is financial and the
// repository public). The only money shown is the sheet's own grand totals, so the sheet can be seen to tally.
// Work from a COPY of the workbook, never the original: this only reads, but the original is a morning's work.
import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { checkBillsSheet, readCostTypeList, INFORMATIONAL } from "./lib/bills-sheet-check.mjs";
import { parseCsv } from "./lib/csv.mjs";

const argv = process.argv.slice(2);
const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
const file = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
if (!file) {
  console.log('usage: node scripts/check-bills-sheet.mjs <workbook.xlsx> [--import <converted.csv>] [--kinds <cost-types.txt>] [--residents <codes.txt>] [--sheet "Line items"]');
  process.exit(2);
}

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const sheetName = flag("--sheet") ?? "Line items";
const ws = wb.getWorksheet(sheetName);
if (!ws) {
  console.log(`no sheet called "${sheetName}" (the workbook has ${wb.worksheets.length} sheets: ${wb.worksheets.map((s) => s.name).join(", ")})`);
  process.exit(2);
}
const width = ws.columnCount;
const flat = (v) => {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("formula" in v || "sharedFormula" in v) return { formula: true, result: v.result };
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
    if ("error" in v) return String(v.error);
  }
  return v ?? null;
};
const header = [];
for (let c = 1; c <= width; c++) header.push(flat(ws.getRow(1).getCell(c).value));
const body = [];
for (let r = 2; r <= ws.rowCount; r++) {
  const cells = [];
  for (let c = 1; c <= width; c++) cells.push(flat(ws.getRow(r).getCell(c).value));
  body.push(cells);
}

const opts = { kindCol: flag("--kind-col") ?? "kind", residentCol: flag("--resident-col") ?? "resident code" };
if (flag("--kinds")) opts.kinds = readCostTypeList(readFileSync(flag("--kinds"), "utf8"));
if (flag("--residents")) opts.residents = new Set(readFileSync(flag("--residents"), "utf8").split(/\r?\n/).map((s) => s.trim().toUpperCase()).filter(Boolean));
if (flag("--import")) {
  const [head, ...rows] = parseCsv(readFileSync(flag("--import"), "utf8"));
  const ai = head.map((h) => h.trim()).indexOf("amount");
  if (ai < 0) { console.log('the import file has no "amount" column: wrong file'); process.exit(2); }
  opts.importRows = new Map(rows.map((r, i) => [i + 2, Number(r[ai])]));
}

const out = checkBillsSheet(header, body, opts);
console.log(`Sheet "${sheetName}": ${body.length} rows, ${header.filter(Boolean).length} columns`);
if (out.repeatedColumns.length) console.log(`  repeated column headings: ${out.repeatedColumns.join(", ")}`);
if (out.cannotCheck) {
  console.log(`CANNOT CHECK: missing columns ${out.missingColumns.join(", ")}`);
  process.exit(1);
}
for (const s of out.skipped) console.log(`  not checked: ${s}`);
console.log("\nSummary (so it can be seen to tally):");
for (const [k, v] of Object.entries(out.summary)) console.log(`  ${k}: ${typeof v === "number" && k.endsWith("Baht") ? v.toLocaleString("en", { minimumFractionDigits: 2 }) : v}`);

const faults = Object.entries(out.findings).filter(([k]) => !INFORMATIONAL.includes(k));
const info = Object.entries(out.findings).filter(([k]) => INFORMATIONAL.includes(k));
const show = ([k, rows]) => console.log(`  ${k}: ${rows.length}  (sheet rows ${rows.slice(0, 12).join(", ")}${rows.length > 12 ? ", …" : ""})`);
console.log(`\nWould NOT survive a load: ${faults.length === 0 ? "nothing" : faults.length + " kinds of problem"}`);
faults.forEach(show);
if (info.length) {
  console.log("\nNoted, but the loader copes:");
  info.forEach(show);
}
process.exit(faults.length ? 1 : 0);
