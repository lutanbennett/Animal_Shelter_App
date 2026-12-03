// The remaining backlog as a spreadsheet Lutan reads, written plainly.
// Produces: "Cooper Jaidee backlog.xlsx" and a .csv beside it, by default on his Desktop
// (C:/Users/Leidos/OneDrive/Desktop; files he opens go there, never above the repo).
// Sibling of scripts/gen-backlog.mjs, which builds the HTML page; the two share no code on purpose.
// Run, from a checkout whose docs/backlog.md has been synced:
//   node scripts/make-backlog-sheet.mjs [out.xlsx]      (BACKLOG_MD=<path> overrides the backlog)
// The hand-written plain-English descriptions live in scripts/backlog-sheet-rows.json, keyed by
// item id: [area, next step, waiting on, expected]. They cannot be regenerated from backlog.md.
// THE THREE THROWS BELOW ARE THE INSTRUMENT: they name items that shipped, or were filed, since
// the descriptions were last touched. Do not drop them.
// "The job" column is read from the backlog itself, so it cannot drift from the file.
// Styling is deliberately minimal: an earlier build with a whole-row alignment and an
// autoFilter was refused by Excel as corrupt although exceljs read it back without complaint.
// A .csv is written beside the .xlsx as a fallback that cannot be refused.
import ExcelJS from "exceljs";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const BACKLOG = process.env.BACKLOG_MD || join(here, "..", "docs", "backlog.md");
const OUT = process.argv[2] || "C:/Users/Leidos/OneDrive/Desktop/Cooper Jaidee backlog.xlsx";

const ROWS = JSON.parse(readFileSync(join(here, "backlog-sheet-rows.json"), "utf8"));


const text = readFileSync(BACKLOG, "utf8");
const titles = new Map();
for (const line of text.split(/\r?\n/)) {
  const m = line.match(/^- \[ \] <!--#([a-z0-9]{5})--> \*\*(.+?)\*\*/);
  if (m) titles.set(m[1], m[2].trim());
}
const allOpen = text.split(/\r?\n/).filter((l) => /^- \[ \] <!--#[a-z0-9]{5}-->/.test(l)).length;
if (allOpen !== titles.size) throw new Error(`the file holds ${allOpen} open items but only ${titles.size} parsed a title`);
const missing = [...titles.keys()].filter((id) => !ROWS[id]);
const gone = Object.keys(ROWS).filter((id) => !titles.has(id));
if (missing.length) throw new Error(`open items with no row: ${missing.join(", ")}`);
if (gone.length) throw new Error(`rows that are no longer open: ${gone.join(", ")}`);

const rank = (id) => {
  const who = ROWS[id][2];
  if (/Lutan/.test(who)) return 0;
  if (/Director/.test(who)) return 1;
  if (/Nobody|Proof/.test(who)) return 3;
  return 2;
};
const order = [...titles.keys()].sort((a, b) => rank(a) - rank(b) || ROWS[a][0].localeCompare(ROWS[b][0]));
const HEAD = ["Item", "Area", "The job", "Next step", "Waiting on", "Expected"];
const table = order.map((id) => [id, ROWS[id][0], titles.get(id), ROWS[id][1], ROWS[id][2], ROWS[id][3]]);

const wb = new ExcelJS.Workbook();
const ws = wb.addWorksheet("Remaining items");
ws.addRow(HEAD);
for (const r of table) ws.addRow(r);
[9, 15, 56, 56, 26, 12].forEach((w, i) => (ws.getColumn(i + 1).width = w));
ws.getRow(1).font = { bold: true };
for (let r = 2; r <= table.length + 1; r++) {
  for (const c of [3, 4, 5]) ws.getRow(r).getCell(c).alignment = { vertical: "top", wrapText: true };
}
await wb.xlsx.writeFile(OUT);

const csv = [HEAD, ...table].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
writeFileSync(OUT.replace(/\.xlsx$/, ".csv"), "\ufeff" + csv, "utf8");

console.log(`ok — ${table.length} rows -> ${OUT}`);
console.log(`     and ${OUT.replace(/\.xlsx$/, ".csv")}`);
