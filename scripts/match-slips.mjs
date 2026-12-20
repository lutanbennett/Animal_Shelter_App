// match-slips.mjs - matches every payment slip that was read against the shelter's bills and builds the review spreadsheet (#bphfl t6, #slgap t8).
//
//   node scripts/match-slips.mjs                 build slips-review-PERSONAL-DATA.xlsx (private folder + Lutan's Desktop)
//   node scripts/match-slips.mjs --bills <csv>   a different bills file (default: no-date-run, the newest and fullest)
//   node scripts/match-slips.mjs --dry           count only, write nothing
//
// Reads nothing from production and writes to no database: only CSV files in the main checkout's .local/ and the finished workbook.
// Every slip ends in exactly ONE place (matched, possible, no bill, money coming in, not a slip) and nothing is created or attached.
// A second run reads the filled workbook back by transaction ID, keeps every answer and adds only new rows.
// Prints COUNTS only: no payee, amount or slip text ever reaches the console. See docs/decisions/2026-12-20-slip-review-sheet.md.
import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { exitWith } from "./lib/exit.mjs";
import { classify, reviewRows, payeesFromBills, suggestPayees, payeeGroups, answerIn, kbankKind, PLACES } from "./lib/slip-review.mjs";

const ROOT = "C:/Development/Animal_Shelter_App/.local/";
const SLIPS = ROOT + "slip-match-PERSONAL-DATA/slips-read-PERSONAL-DATA.csv";
const TREE = ROOT + "slip-match-PERSONAL-DATA/payments-tree-PERSONAL-DATA.json";
const argv = process.argv.slice(2);
function argv0(k) { return argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined; }
const OUT_DIR = ROOT + "slip-match-PERSONAL-DATA/";
const TEST_OUT = argv0("--out"); // a trial run: read and write only this file, touch neither the private folder nor the Desktop
const OUT = TEST_OUT ?? OUT_DIR + "slips-review-PERSONAL-DATA.xlsx";
const DIFFER = OUT_DIR + "matched-payee-may-differ-PERSONAL-DATA.csv";
const SUGGEST = OUT_DIR + "payee-suggestions-PERSONAL-DATA.csv";
const DESKTOP = (process.env.USERPROFILE || "C:/Users/Leidos") + "/OneDrive/Desktop/slips-review-PERSONAL-DATA.xlsx";
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const BILLS = arg("--bills", ROOT + "bills-journey-PERSONAL-DATA/no-date-run-FINANCIAL-DATA.csv");
const DRY = argv.includes("--dry");

function parseCsv(t) {
  const rows = []; let f = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { f.push(c); c = ""; } else if (ch === "\n") { f.push(c); rows.push(f); f = []; c = ""; } else if (ch !== "\r") c += ch;
  }
  if (c || f.length) { f.push(c); rows.push(f); }
  return rows;
}
function readTable(file) {
  const r = parseCsv(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  const h = r[0];
  return r.slice(1).filter((x) => x.length >= h.length).map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]])));
}
const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;

// ---- inputs ----
const billRows = readTable(BILLS);
const bills = billRows.map((b, i) => ({ id: "row " + (i + 2), date: (b.date || "").trim(), amount: Number(String(b.amount).replace(/[^0-9.]/g, "")) || 0, supplierId: (b.account || "").trim(), coversMonth: (b.covers_month || "").trim(), kind: b.kind, place: (b.place || "").trim(), desc: b.description || "" }));
const slipRows = readTable(SLIPS);
const driveId = new Map();
for (const list of Object.values(JSON.parse(fs.readFileSync(TREE, "utf8")))) for (const f of list) if (!driveId.has(f.md5Checksum)) driveId.set(f.md5Checksum, f.id);
const txnCount = new Map();
for (const s of slipRows) if (s.transaction_id) txnCount.set(s.transaction_id, (txnCount.get(s.transaction_id) ?? 0) + 1);
const slips = slipRows.map((s) => ({
  // The row key is the transaction id; two images sharing one id get their own keys so neither answer overwrites the other.
  key: s.transaction_id ? (txnCount.get(s.transaction_id) > 1 ? s.transaction_id + "#" + s.md5.slice(0, 6) : s.transaction_id) : "md5:" + s.md5,
  md5: s.md5, amount: s.amount, date: s.date, payee: s.payee_raw || s.account, note: s.note_raw || s.description, bank: s.bank, txn: s.transaction_id,
  year: s.year, needsLook: s.needs_look, amountFlag: s.amount_flag, bankName: s.bank === "bangkok" ? "Bangkok Bank" : s.bank === "kbank" ? "Kbank" : "not a slip",
  link: driveId.has(s.md5) ? "https://drive.google.com/file/d/" + driveId.get(s.md5) + "/view" : "",
}));

// ---- the answers already given (second run) ----
const answers = new Map();
const payeeAnswers = new Map(); // match key -> { answer, notes, supplier }
if (fs.existsSync(OUT)) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(OUT);
  const ws = wb.getWorksheet("To review");
  if (ws) {
    const head = {}; ws.getRow(1).eachCell((c, n) => (head[String(c.value).trim()] = n));
    ws.eachRow((row, n) => {
      if (n === 1) return;
      const key = String(row.getCell(head["Transaction ID"]).value ?? "").trim();
      const a = String(row.getCell(head["Your answer for this slip"] ?? head["Shelter or personal"]).value ?? "").trim(); // old and new layout
      const note = String(row.getCell(head["Notes"]).value ?? "").trim();
      if (key && (a || note)) answers.set(key, { answer: a, notes: note });
    });
  }
  const wp = wb.getWorksheet("Payees");
  if (wp) {
    const head = {}; wp.getRow(2).eachCell((c, n) => (head[String(c.value).trim()] = n));
    const val = (row, h) => String(head[h] ? row.getCell(head[h]).value ?? "" : "").trim();
    wp.eachRow((row, n) => {
      if (n <= 2 || !head["Match key"]) return;
      const key = val(row, "Match key"); const a = val(row, "Your answer for this payee"), notes = val(row, "Notes"), sup = val(row, "Supplier name (optional)");
      if (key && (a || notes || sup)) payeeAnswers.set(key, { answer: a, notes, supplier: sup });
    });
  }
}

// ---- the run ----
const payees = payeesFromBills(bills, slips);
const { rows, dayCounts } = classify({ slips, bills, payees });
const by = Object.fromEntries(PLACES.map((p) => [p, rows.filter((r) => r.place === p)]));
const review = reviewRows(rows, answers);
const suggestions = suggestPayees(rows, bills);
const groups = payeeGroups(review, suggestions);
// One-by-one slips sit together at the top of To review; then the rest, payee by payee.
review.sort((x, y) => Number(!!y.singly) - Number(!!x.singly) || x.payeeNo - y.payeeNo || x.slip.date.localeCompare(y.slip.date) || x.slip.key.localeCompare(y.slip.key));
const byNo = new Map(groups.map((g) => [g.no, g]));
for (const r of review) Object.assign(r, { handAnswer: r.answer }, answerIn(r, byNo.get(r.payeeNo), payeeAnswers.get(byNo.get(r.payeeNo).key)?.answer ?? ""));
const total = PLACES.reduce((n, p) => n + by[p].length, 0);

const exact = bills.filter((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.date)).length;
const usedBills = new Set(by.matched.flatMap((r) => r.billIds));
const billYear = (b) => b.date.slice(0, 4);
console.log(`bills file: ${path.basename(BILLS)}: ${bills.length} bills, ${exact} with an exact day (${bills.filter((b) => b.kind === "Electricity" || b.kind === "Water").length} utilities included)`);
console.log(`slips: ${slips.length}  ->  ` + PLACES.map((p) => `${p} ${by[p].length}`).join(", ") + `   total ${total} ${total === slips.length ? "(adds up)" : "(DOES NOT ADD UP)"}`);
for (const bank of ["bangkok", "kbank"]) console.log(`  ${bank}: ` + PLACES.map((p) => `${p} ${by[p].filter((r) => r.slip.bank === bank).length}`).join(", "));
for (const y of ["2024", "2025", "2026"]) console.log(`  ${y}: ` + PLACES.map((p) => `${p} ${by[p].filter((r) => r.slip.year === y).length}`).join(", "));
console.log(`matched on rung 1 (same day, amount, supplier): ${by.matched.filter((r) => r.rung === 1).length}; rung 2 (same day, amount): ${by.matched.filter((r) => r.rung === 2).length}`);
console.log(`possible by reason: ` + Object.entries(by.possible.reduce((m, r) => ((m[r.why] = (m[r.why] ?? 0) + 1), m), {})).map(([k, v]) => `${k.replace(/\d+ days?/, "N days")} ${v}`).join("; "));
console.log(`slips newly given a possible bill by paying 1, 2, 3 days off: ${dayCounts.join(", ")}`);
console.log(`bills with no slip: ${bills.length - usedBills.size} of ${bills.length} (${bills.filter((b) => !usedBills.has(b.id) && /^\d{4}-\d{2}-\d{2}$/.test(b.date)).length} dated); with a matched slip: ${usedBills.size}; years of matched bills: ${["2024", "2025", "2026"].map((y) => y + " " + by.matched.filter((r) => billYear(bills.find((b) => b.id === r.billIds[0])) === y).length).join(", ")}`);
console.log(`to review: ${review.length} rows (${review.filter((r) => r.isNew).length} new, ${review.length - review.filter((r) => r.isNew).length} already answered), ${new Set(review.map((r) => r.slip.payee.toLowerCase())).size} distinct payees, ${review.filter((r) => !r.slip.note).length} with no readable note, ${review.filter((r) => r.slip.link).length} with an image link`);
const weak = by.possible.filter((r) => /^weak:/.test(r.group));
console.log(`same day and amount but slip and bill do not look like the same business (held as possible, not matched): ${weak.length}; round amounts (a multiple of 10) among the ${by.matched.length} kept matches: ${by.matched.filter((r) => Number(r.slip.amount) % 10 === 0).length}`);
const handN = review.filter((r) => r.by === "by hand").length, payeeN = review.filter((r) => r.by === "by payee").length, singlyN = review.filter((r) => r.singly).length;
console.log(`by payee: ${groups.length} payees (${groups.filter((g) => g.fills > 0).length} with slips a payee answer can fill), ${singlyN} slips to answer one by one, ${review.length - singlyN} fillable by a payee answer; answers kept: ${answers.size} on slips, ${payeeAnswers.size} on payees; in effect now: ${handN} by hand, ${payeeN} by payee; payees with a "may be the same as" hint: ${groups.filter((g) => g.mayBe.length).length}; joined spellings: ${groups.filter((g) => g.spellings.size > 1).length} payees`);
console.log(`one by one, by reason: ` + Object.entries(review.filter((r) => r.singly).reduce((m, r) => ((m[r.singly] = (m[r.singly] ?? 0) + 1), m), {})).map(([k, v]) => `${k} ${v}`).join("; "));
console.log(`payee suggestions: ${suggestions.length} (written to a private file, loaded nowhere)`);
if (DRY) await exitWith(total === slips.length ? 0 : 1);
else {
  // ---- the workbook ----
  const FONT = { name: "Tahoma", size: 10 };
  const wb = new ExcelJS.Workbook();
  const sheet = (name, cols, data, widths) => {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.addRow(cols).font = { ...FONT, bold: true };
    for (const d of data) { const r = ws.addRow(d.map((v) => (v && typeof v === "object" && v.hyperlink ? { text: "Open image", hyperlink: v.hyperlink } : v))); r.font = FONT; r.eachCell((c) => (c.alignment = { vertical: "top", wrapText: true })); }
    widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
    return ws;
  };
  const link = (r) => (r.slip.link ? { hyperlink: r.slip.link } : "");
  const kbankKindOf = (r) => kbankKind(r.slip);
  const hint = (r) => ({ wages: "looks like wages", personal: "looks personal", lump: "looks like a lump repayment", gateway: "paid through a gateway" })[r.kind] ?? "";
  const look = (r) => [r.slip.needsLook, r.slip.amountFlag].filter(Boolean).join("; ");
  const desc = (r) => r.slip.note || "(note could not be read - please look at the image)";
  // ---- Payees (the first sheet): one answer here fills that payee's slips on To review, by formula, so it works the moment he picks it ----
  const nP = groups.length, nR = review.length, pEnd = nP + 2, rEnd = nR + 1;
  const wsP = wb.addWorksheet("Payees", { views: [{ state: "frozen", ySplit: 2, xSplit: 2 }] });
  const pHead = ["No.", "Payee", "Slips", "Total (baht)", "First", "Last", "What the notes say (examples)", "Looks like (a hint only)", "May be the same as (not joined)", "Slips to answer one by one", "Slips this answer fills", "Your answer for this payee", "Notes", "Supplier name (optional)", "Suggested supplier (from matched bills)", "Slips still without an answer", "Match key"];
  const payeeLeft = groups.filter((g) => g.fills > 0 && !(payeeAnswers.get(g.key)?.answer)).length;
  const slipsLeft = review.filter((r) => !r.answer).length;
  const singlyLeft = review.filter((r) => r.singly && !r.answer).length;
  wsP.addRow([null]); wsP.addRow(pHead);
  wsP.getCell("A1").value = { formula: `"Payees still to answer: "&SUMPRODUCT((L3:L${pEnd}="")*(K3:K${pEnd}>0))&"     Slips still without an answer: "&SUMPRODUCT(--('To review'!K2:K${rEnd}=""))&" of ${nR}     of those, to answer one by one: "&SUMPRODUCT(('To review'!P2:P${rEnd}<>"")*('To review'!K2:K${rEnd}=""))`, result: `Payees still to answer: ${payeeLeft}     Slips still without an answer: ${slipsLeft} of ${nR}     of those, to answer one by one: ${singlyLeft}` };
  wsP.mergeCells("A1:I1"); wsP.getRow(1).height = 24; wsP.getCell("A1").font = { ...FONT, size: 12, bold: true }; wsP.getCell("A1").alignment = { vertical: "middle" };
  wsP.getRow(2).font = { ...FONT, bold: true }; wsP.getRow(2).alignment = { vertical: "top", wrapText: true };
  groups.forEach((g, i) => {
    const r = i + 3, pa = payeeAnswers.get(g.key) ?? { answer: "", notes: "", supplier: "" };
    const open = review.filter((x) => x.payeeNo === g.no && !x.answer).length;
    const row = wsP.addRow([g.no, g.name, g.rows.length, Math.round(g.total * 100) / 100, g.first, g.last, g.examples.join("\n"), g.looks, g.mayBe.join("\n"), g.singlyCount, g.fills, pa.answer, pa.notes, pa.supplier, g.suggested, null, g.key]);
    row.getCell(16).value = { formula: `COUNTIFS('To review'!$O$2:$O$${rEnd},A${r},'To review'!$K$2:$K$${rEnd},"")`, result: open };
    row.font = FONT; row.eachCell((c) => (c.alignment = { vertical: "top", wrapText: true }));
  });
  [6, 34, 8, 14, 12, 12, 52, 30, 30, 14, 12, 18, 30, 26, 28, 14, 20].forEach((w, i) => (wsP.getColumn(i + 1).width = w));
  wsP.getColumn(4).numFmt = "#,##0.00"; wsP.getColumn(17).font = { ...FONT, color: { argb: "FF999999" } };
  wsP.dataValidations.add(`L3:L${Math.max(pEnd, 3)}`, { type: "list", allowBlank: true, formulae: ['"Shelter,Personal,Not sure"'] });
  wsP.getColumn(12).eachCell({ includeEmpty: true }, (c, n) => { if (n > 2) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } }; });

  const toReview = ["Date", "Payee", "Amount", "What the slip says it was for", "Bank", "Looks like (a hint only)", "Reading needs a look", "Image", "Transaction ID", "Your answer for this slip", "Answer in effect", "Answered by", "Notes", "Why it is here", "Payee no.", "Answer it one by one because", "Answer from its payee"];
  const ws1 = sheet("To review", toReview,
    review.map((r, i) => { const n = i + 2; const pe = byNo.get(r.payeeNo); const fromPayee = !r.singly ? (payeeAnswers.get(pe.key)?.answer ?? "") : "";
      return [r.slip.date, r.slip.payee, parseNum(r.slip.amount), desc(r), r.slip.bankName, [hint(r), kbankKindOf(r)].filter(Boolean).join("; "), look(r), link(r), r.slip.key, r.handAnswer,
        { formula: `IF(TRIM(J${n})<>"",J${n},Q${n})`, result: r.answer },
        { formula: `IF(TRIM(J${n})<>"","by hand",IF(Q${n}<>"","by payee",IF(P${n}<>"","ask this one on its own","not answered yet")))`, result: r.by },
        r.notes, r.place === "none" ? r.why : /^(near|weak):/.test(r.group) ? "possible bill, see Possible matches: " + r.why : "answered before", r.payeeNo, r.singly,
        { formula: `IF(P${n}<>"","",IFERROR(INDEX(Payees!$L$3:$L$${pEnd},MATCH(O${n},Payees!$A$3:$A$${pEnd},0))&"",""))`, result: fromPayee }];
    }), [12, 30, 12, 46, 12, 22, 24, 12, 26, 18, 16, 20, 30, 24, 8, 28, 16]);
  ws1.dataValidations.add(`J2:J${Math.max(rEnd, 2)}`, { type: "list", allowBlank: true, formulae: ['"Shelter,Personal,Not sure"'] });
  ws1.addConditionalFormatting({ ref: `L2:L${Math.max(rEnd, 2)}`, rules: [
    { type: "expression", formulae: ['$L2="by hand"'], style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFBDD7EE" } } } },
    { type: "expression", formulae: ['$L2="by payee"'], style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFE2EFDA" } } } },
    { type: "expression", formulae: ['$L2="ask this one on its own"'], style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFFCE4D6" } } } }] });
  ws1.getColumn(3).numFmt = "#,##0.00";
  ws1.getCell("J1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } };
  const billOf = (id) => bills.find((b) => b.id === id);
  const bt = (ids) => ids.map((id) => { const b = billOf(id); return `${id}: ${b.date || "no exact day"}, ${b.amount.toFixed(2)}, ${b.supplierId || "no supplier"}`; }).join("\n");
  const grouped = [...by.possible].sort((a, b) => a.group.localeCompare(b.group) || a.slip.date.localeCompare(b.slip.date));
  sheet("Possible matches", ["Group", "Date", "Payee", "Amount", "What the slip says it was for", "Bank", "Image", "Transaction ID", "Why it is only possible", "Bill or bills it might be"],
    grouped.map((r) => [r.group, r.slip.date, r.slip.payee, parseNum(r.slip.amount), desc(r), r.slip.bankName, link(r), r.slip.key, r.why + (r.difference != null ? ` (slip is ${r.difference.toFixed(2)} off)` : ""), bt(r.billIds)]), [14, 12, 28, 12, 40, 12, 12, 26, 34, 60]);
  sheet("Money coming in", ["Date", "Payee", "Amount", "What the slip says it was for", "Bank", "Image", "Transaction ID"], by.income.map((r) => [r.slip.date, r.slip.payee, parseNum(r.slip.amount), desc(r), r.slip.bankName, link(r), r.slip.key]), [12, 30, 12, 50, 12, 12, 26]);
  sheet("Matched", ["Date", "Payee", "Amount", "Bank", "Image", "Transaction ID", "How it matched", "Bill"], by.matched.map((r) => [r.slip.date, r.slip.payee, parseNum(r.slip.amount), r.slip.bankName, link(r), r.slip.key, r.why, bt(r.billIds)]), [12, 30, 12, 12, 12, 26, 30, 60]);
  const how = wb.addWorksheet("How to use this");
  [
    "What this is: every payment slip that was read, sorted against the shelter's bills. Nothing here creates or changes a bill.",
    "Payees (the first sheet): one row per payee. Pick Shelter, Personal or Not sure in the yellow column and every slip of that payee gets that answer at once, on To review, by itself. Payees you answer cannot lose their slips: an answer on a single slip always wins over its payee's. The line at the top counts what is left.",
    "Slips that are NOT filled by a payee answer (the note says me or names a person, the payee looks like both kinds, a payment gateway, or the note could not be read) are listed first on To review, in orange when you reach them, and each needs its own answer. The Payees sheet says how many each payee has.",
    "Supplier name (optional) on Payees: if you know which supplier a payee is, type its name. A suggestion is offered where the bills prove it. Nothing is loaded anywhere.",
    "May be the same as: payees that might be one business spelt two ways. They are NOT joined: answer each, or tell the planner.",
    "To review: one row for each slip that matches no bill. The 'What the slip says it was for' column is the slip's own note. Please decide each one.",
    "Your answer for this slip: pick Shelter, Personal or Not sure. It always wins over the payee's answer; Answered by says which one is in effect (by hand, by payee). Write anything you want to remember in Notes.",
    "Rows that look alike (same payee) sit next to each other, so you can go down a block quickly.",
    "Looks like (a hint only): wages, personal, lump repayment or gateway. It is a guess from the words on the slip, never an answer. A note of 'me' can be a real shelter cost you paid yourself.",
    "Possible matches: slips that might belong to a bill (paid a few days off, a bill with no exact day, or more than one bill fits). A person decides, so nothing is settled here. Rows in the same Group belong together.",
    "Money coming in: slips whose note reads like money received. Check these are not shelter spending.",
    "Matched: the same day and amount as exactly one bill. Please glance at them: a wrong match hides a missing bill.",
    "Image: opens the slip in the shelter's Google Drive (same sharing as before).",
    "If the program is run again, it keeps every answer you have given (it finds each by its Transaction ID) and only adds new rows. Please do not change the Transaction ID column.",
  ].forEach((t) => (how.addRow([t]).font = FONT));
  how.getColumn(1).width = 150;
  how.eachRow((r) => (r.alignment = { wrapText: true, vertical: "top" }));
  wb.worksheets.forEach((w) => w.eachRow((r) => r.eachCell((c) => (c.font = { ...FONT, bold: c.font?.bold })))); // Thai needs a font that has it
  wb.views = [{ activeTab: 0, firstSheet: 0, visibility: "visible" }];
  wb.calcProperties = { fullCalcOnLoad: true };
  await wb.xlsx.writeFile(OUT);
  if (!TEST_OUT) fs.copyFileSync(OUT, DESKTOP);
  if (!TEST_OUT) {
  fs.writeFileSync(DIFFER, "\uFEFFdate,slip payee,slip note,amount,bill,bill supplier,bill kind,bill description\n" + weak.map((r) => { const b = billOf(r.billIds[0]); return [r.slip.date, r.slip.payee, r.slip.note, r.slip.amount, b.id, b.supplierId, b.kind, b.desc.slice(0, 80)].map(q).join(","); }).join("\n") + "\n");
  fs.writeFileSync(SUGGEST, "\uFEFFslip payee,supplier name on the bills,times seen\n" + suggestions.map((s) => [q(s.payee), q(s.supplier), s.seen].join(",")).join("\n") + "\n");
  }
  console.log("workbook written (private folder and Desktop, PERSONAL-DATA in the name)");
  await exitWith(total === slips.length ? 0 : 1);
}

function parseNum(v) { const n = Number(String(v).replace(/[^0-9.]/g, "")); return String(v).trim() && Number.isFinite(n) ? n : ""; }
