// exit-ok: a plain converter; exits only after its files are written
// Turn the splitting workbook ("Line items") into the files scripts/load-bills.mjs reads (#blimp t54, t61). Touches no database.
//   node scripts/bills-sheet-to-loader.mjs <workbook.xlsx> --import <converter's import.csv> --out <new import.csv>
// --kinds <cost-types.txt>: a kind differing only in capitals is written as that list spells it; one not on it is reported.
//        [--hold-back <bill numbers, one per line>] [--blood-test-types <names, one per line>] [--sheet "Line items"]
// --import is the converter's ORIGINAL file; its .no-name.csv, .vat.csv and .lines.csv are read beside it. Writes <out> and the same three beside it,
// <out>.rows.csv (new import row -> sheet bill number) and <out>.to-fix.txt (every sheet row that would not load, and why): all real data, keep in .local/.
// Work from a COPY of the workbook. Prints counts only. See scripts/lib/bills-sheet-load.mjs for the rules.
import { readFileSync, writeFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { parseCsv } from "./lib/csv.mjs";
import { readCostTypeList } from "./lib/bills-sheet-check.mjs";
import { convertSheet, toCsv } from "./lib/bills-sheet-load.mjs";
import { readSidecar, readLinesSidecar } from "./lib/bills-load.mjs";

const argv = process.argv.slice(2);
const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
const workbook = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
const importFile = flag("--import");
const out = flag("--out");
if (!workbook || !importFile || !out) {
  console.log("usage: node scripts/bills-sheet-to-loader.mjs <workbook.xlsx> --import <import.csv> --out <new import.csv> [--hold-back <file>] [--blood-test-types <file>] [--sheet name]");
  process.exit(2);
}
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(workbook);
const ws = wb.getWorksheet(flag("--sheet") ?? "Line items");
if (!ws) { console.log("no such sheet"); process.exit(2); }
const flat = (v) => {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("formula" in v || "sharedFormula" in v) return v.result ?? "";
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
  }
  return v ?? "";
};
const width = ws.columnCount;
const header = [], rows = [];
for (let c = 1; c <= width; c++) header.push(flat(ws.getRow(1).getCell(c).value));
for (let r = 2; r <= ws.rowCount; r++) { const cells = []; for (let c = 1; c <= width; c++) cells.push(flat(ws.getRow(r).getCell(c).value)); rows.push(cells); }

const [ih, ...ir] = parseCsv(readFileSync(importFile, "utf8").replace(/^\uFEFF/, ""));
const body = ir.length;
const baseSidecars = {
  noName: readSidecar(readFileSync(importFile + ".no-name.csv", "utf8").replace(/^\uFEFF/, ""), "no_name_on_receipt", body),
  vat: readSidecar(readFileSync(importFile + ".vat.csv", "utf8").replace(/^\uFEFF/, ""), "vat_amount", body),
  lines: readLinesSidecar(readFileSync(importFile + ".lines.csv", "utf8").replace(/^\uFEFF/, ""), body),
};
const lineList = (f) => readFileSync(f, "utf8").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const holdBack = new Set(flag("--hold-back") ? lineList(flag("--hold-back")).map((s) => /^(\d+)\b/.exec(s)?.[1]).filter(Boolean).map(Number) : []);
const labTypes = flag("--blood-test-types") ? new Set(lineList(flag("--blood-test-types")).map((s) => s.toLowerCase())) : null;

// --procedure-types <names, one per line>: a procedure the sheet names is written as that type's own name; a word that is none of them is a finding.
const procTypes = flag("--procedure-types") ? new Map(lineList(flag("--procedure-types")).map((s) => [s.toLowerCase(), s])) : null;
const kinds = flag("--kinds") ? new Set([...readCostTypeList(readFileSync(flag("--kinds"), "utf8")), "Discount", "Deposit"]) : null; // Discount and Deposit (0543) are real cost types the Desktop list predates
const r = convertSheet({ header, rows, base: { header: ih, rows: ir }, baseSidecars, holdBack, labTypes, kinds, procTypes });
writeFileSync(out, toCsv([r.out.header, ...r.out.importRows]));
writeFileSync(out + ".no-name.csv", r.out.noName);
writeFileSync(out + ".vat.csv", r.out.vat);
writeFileSync(out + ".lines.csv", r.out.lines);
writeFileSync(out + ".rows.csv", toCsv([["import row", "sheet bill"], ...r.out.rowMap]));
writeFileSync(out + ".to-fix.txt", r.findings.map((f) => `sheet row ${f.sheetRow} (bill ${f.bill}): ${f.why}`).join("\n") + "\n");
console.log("converted:", JSON.stringify(r.counts));
const by = {};
for (const f of r.findings) by[f.why] = (by[f.why] ?? 0) + 1;
console.log("sheet rows that would not load, by reason:", JSON.stringify(by));
