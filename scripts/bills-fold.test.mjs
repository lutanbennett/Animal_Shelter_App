import test from "node:test";
import assert from "node:assert/strict";
(await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
const { planFolds, applyFolds, animalOf, statedTotal, depositAndBalance, foldRowsFromCsv } = await import("./lib/bills-fold.mjs");
const { billEntries } = await import("./lib/bills-load.mjs");

// Every name, number and figure here is invented.
const A = "Acme Vets";
const rows = [
  { line: 2, date: "2026-01-10", amount: 5000, account: A, description: "Inpatient deposit (deposit slip) for dog Pip CM-1111-01" },
  { line: 3, date: "2026-01-11", amount: 700, account: A, description: "Dog Pip inpatient discharge AN 10/69: hospital fee 200; medicine 5,500; grand total 5,700" },
  { line: 4, date: "2026-02-01", amount: 900, account: A, description: "Dog Rex: hospital fee 200" },
  { line: 5, date: "2026-02-02", amount: 1000, account: A, description: "Deposit for expenses (pet Moss)" },
  { line: 6, date: "2026-02-03", amount: 400, account: A, description: "Dog Moss inpatient: hospital fee 400" },
  { line: 7, date: "2026-03-01", amount: 2500, account: "Shop", description: "Cabinet x1 = 2,500; deposit 1,000, balance 1,500." },
  { line: 8, date: "2026-03-05", amount: 3000, account: A, description: "Vet DEPOSIT paid 3,000.00 for Ash - NOT matched to an invoice" },
];

test("animal and stated total are read from the description", () => {
  assert.equal(animalOf("Dog Pip inpatient discharge AN 10/69"), "pip");
  assert.equal(animalOf("Inpatient deposit for dog Fu Fu CM-1-08"), "fu fu");
  assert.equal(animalOf("Receipt 5, dog Mui: lab 1"), "mui");
  assert.equal(statedTotal("x; grand total 14,442"), 1444200);
  assert.equal(statedTotal("x; grand total 14,442 · Supplier: Y"), 1444200);
  assert.equal(statedTotal("x = 3,530 (2,430 + 1,100)"), null);
  assert.deepEqual(depositAndBalance("deposit 1,000, balance 1,500", 2500), { deposit: 100000, balance: 150000 });
  assert.equal(depositAndBalance("deposit 1,000, balance 1,500", 2600), null);
});

test("a deposit folds only when the bill's stated total closes to the satang; the rest stay, with a reason", () => {
  const p = planFolds(rows);
  assert.deepEqual(p.folds.map((f) => [f.bill, f.deposit, f.total]), [[3, 2, 570000]]);
  assert.deepEqual(p.splits, [{ line: 7, deposit: 100000, balance: 150000 }]);
  assert.deepEqual(p.openDeposits.map((o) => o.line), [5, 8]); // Moss: no stated total; Ash: no later bill
});

test("a different amount never pairs, even for the same animal", () => {
  const off = rows.map((r) => (r.line === 3 ? { ...r, amount: 701 } : r));
  assert.equal(planFolds(off).folds.length, 0);
});

test("a different supplier account never pairs", () => {
  const other = rows.map((r) => (r.line === 3 ? { ...r, account: "Other" } : r));
  assert.equal(planFolds(other).folds.length, 0);
});

const good = (r) => ({ line: r.line, route: "general", kindId: "k", kindLabel: "Vet", placeId: null, accountId: null, supplierId: "s", supplierLocationId: null, remainder: false, reading: null, amount: r.amount, dateColumns: { bill_date: r.date }, note: r.description, coversMonth: null, description: r.description });

test("folding is one edit: the total is unchanged, the deposit row is gone, and its facts ride on the bill's note", () => {
  const g = rows.map(good);
  const before = g.reduce((n, x) => n + Math.round(x.amount * 100), 0);
  const out = applyFolds(g, planFolds(rows));
  assert.equal(out.good.reduce((n, x) => n + Math.round(x.amount * 100), 0), before);
  assert.equal(out.good.find((x) => x.line === 3).amount, 5700);
  assert.equal(out.good.some((x) => x.line === 2), false);
  assert.match(out.good.find((x) => x.line === 3).note, /deposit 5,000\.00 on 2026-01-10 \(Inpatient deposit/);
  assert.equal(g.find((x) => x.line === 3).amount, 700); // input untouched
  assert.deepEqual(out.good.filter((x) => x.line === 7 || x.line === 9).map((x) => [x.line, x.amount]), [[7, 1000], [9, 1500]]);
  assert.deepEqual(out.linesToForget, [7]);
});

test("a re-run changes nothing: the same file plans the same folds", () => {
  assert.deepEqual(planFolds(rows), planFolds(rows.map((r) => ({ ...r }))));
});

test("the load takes both as given, but refuses lines over the bill: only the fold makes the discharge loadable", () => {
  const lines = new Map([[3, [{ description: "stay", amount: 200 }, { description: "medicine", amount: 5500 }]]]);
  const args = { noName: new Map(), vat: new Map(), lines };
  assert.throws(() => billEntries([good(rows[1])], args), /lines add up to more than the bill/);
  const folded = applyFolds(rows.map(good), planFolds(rows)).good.filter((x) => x.line === 3);
  assert.equal(billEntries(folded, args)[0].p_bill.amount, 5700);
});

test("rows from the csv carry the file's own line numbers", () => {
  const out = foldRowsFromCsv([["date", "amount", "account", "description"], ["2026-01-01", "10.50", "A", "d"]]);
  assert.deepEqual(out, [{ line: 2, date: "2026-01-01", amount: 10.5, account: "A", description: "d" }]);
});
