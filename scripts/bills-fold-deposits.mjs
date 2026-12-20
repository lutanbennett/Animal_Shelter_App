// exit-ok: a plain report; reads one file, writes one private list, touches no database
// What the load's --fold-deposits will do to an import file, with the sums shown (#blimp t57).
//   node scripts/bills-fold-deposits.mjs <import.csv> [--list <private-list.txt>]
// Console: COUNTS only (the repository is public). The list file holds names and figures: write it to the Desktop or .local/, never into the repo.
import { readFileSync, writeFileSync } from "node:fs";
(await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
const { planFolds, foldRowsFromCsv } = await import("./lib/bills-fold.mjs");
const { parseCsv, decodeUtf8Csv } = await import("../src/lib/csv-read.ts");
const argv = process.argv.slice(2);
const file = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
const listPath = argv.includes("--list") ? argv[argv.indexOf("--list") + 1] : null;
if (!file) { console.log("usage: node scripts/bills-fold-deposits.mjs <import.csv> [--list <file>]"); process.exit(2); }
const csv = parseCsv(decodeUtf8Csv(readFileSync(file)).text).rows;
const rows = foldRowsFromCsv(csv);
const plan = planFolds(rows);
const by = new Map(rows.map((r) => [r.line, r]));
const m = (s) => (s / 100).toLocaleString("en-US", { minimumFractionDigits: 2 });
const total = rows.reduce((n, r) => n + Math.round(r.amount * 100), 0);
const deposits = plan.folds.reduce((n, f) => n + f.depositAmount, 0);
// After: each folded bill takes deposit + bill and its deposit row goes; a split row is the same total in two.
const gone = new Set(plan.folds.map((f) => f.deposit));
const raise = new Map(plan.folds.map((f) => [f.bill, f.depositAmount]));
const after = rows.filter((r) => !gone.has(r.line)).reduce((n, r) => n + Math.round(r.amount * 100) + (raise.get(r.line) ?? 0), 0);
console.log(`rows: ${rows.length}; total before ${m(total)}; total after ${m(after)}; difference ${m(after - total)}`);
console.log(`deposits folded into their bill: ${plan.folds.length} (${m(deposits)} moved onto those bills, and the same rows removed)`);
console.log(`bills that say they were paid out of a deposit, left alone for you to match: ${plan.paidFromDeposit.length}`);
console.log(`rows split into two payments: ${plan.splits.length}`);
console.log(`deposits left as their own row: ${plan.openDeposits.length} (${m(plan.openDeposits.reduce((n, o) => n + o.amount, 0))})`);
for (const o of Object.entries(plan.openDeposits.reduce((a, o) => ({ ...a, [o.reason]: (a[o.reason] ?? 0) + 1 }), {}))) console.log(`  ${o[1]} x ${o[0]}`);
if (listPath) {
  const L = ["DEPOSITS: PRIVATE FINANCIAL DATA. Row numbers are the import file's own line numbers.", ""];
  L.push("FOLDED (deposit + bill = the total the bill itself states):");
  for (const f of plan.folds) L.push(`  row ${f.bill} (${by.get(f.bill).date}): ${m(f.billAmount)} + deposit ${m(f.depositAmount)} (row ${f.deposit}, ${by.get(f.deposit).date}) = ${m(f.total)}   <- stated on the bill`);
  L.push("", "SPLIT INTO TWO PAYMENTS:");
  for (const s of plan.splits) L.push(`  row ${s.line}: ${m(s.deposit + s.balance)} -> ${m(s.deposit)} deposit + ${m(s.balance)} balance`);
  L.push("", "LEFT AS THEY ARE, NEEDING YOUR EYES (no bill proves the sum):");
  L.push(`  (also: row(s) ${plan.paidFromDeposit.join(", ")} say they were paid out of a deposit and are bills, not deposits: match each to its deposit above)`);
  for (const o of plan.openDeposits) L.push(`  row ${o.line} (${by.get(o.line).date}) ${m(o.amount)}: ${o.reason}. ${by.get(o.line).description.slice(0, 90)}`);
  L.push("", "YOUR WORKBOOK (not touched): the two folded bills still carry their old row total there, so their lines add up to more than it. When you next work in it, set each folded bill's total to the full figure shown above.");
  L.push("", "WHAT WOULD SETTLE EACH ONE: tell us the row of its final bill (we fold it, one line), or that it was refunded or is not an admission deposit. Until then it stays a row of its own and nothing is lost.");
  writeFileSync(listPath, L.join("\r\n") + "\r\n");
  console.log("private list written");
}
