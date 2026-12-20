// Invented rows only. Run: node --test scripts/lib/slip-review.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { classify, reviewRows, payeesFromBills, suggestPayees } from "./slip-review.mjs";

const bill = (id, date, amount, supplierId = "", coversMonth = "") => ({ id, date, amount, supplierId, coversMonth });
const slip = (n, date, amount, payee = "SHOP", note = "supplies", extra = {}) => ({ key: "T" + n, md5: "m" + n, amount, date, payee, note, bank: "bangkok", txn: "T" + n, ...extra });
const bills = [bill("b1", "2026-01-05", 100, "Shop A"), bill("b2", "2026-01-06", 250.5), bill("b3", "", 80), bill("b4", "2026-01-10", 40), bill("b5", "2026-01-10", 40), bill("b6", "2026-01-20", 90)];
const placeOf = (rows, n) => rows.find((r) => r.slip.md5 === "m" + n).place;

test("every slip ends in exactly one place and the counts add up", () => {
  const slips = [
    slip(1, "2026-01-05", "100.00", "Shop A"), slip(2, "2026-01-06", "250.50"), slip(3, "2026-01-07", "999.00"),
    slip(4, "2026-01-11", "40.00"), slip(5, "2026-01-12", "80.00"), slip(6, "2026-01-15", "30.00", "X", "LCA Staff Salary"),
    slip(7, "2026-01-16", "55.00", "ME", "sold the old crates"), slip(8, "2026-01-02", "5", "", "", { bank: "other", txn: "" }),
    slip(9, "2026-01-30", "12.00", "Y", "a", { txn: "DUP" }), slip(10, "2026-01-30", "12.00", "Y", "a", { txn: "DUP" }),
    slip(11, "2026-01-20", "90.00"), slip(12, "2026-01-20", "1.772.50"),
  ];
  const { rows } = classify({ slips, bills, payees: payeesFromBills(bills) });
  assert.equal(rows.length, slips.length);
  assert.equal(new Set(rows.map((r) => r.slip.md5)).size, slips.length);
  assert.equal(placeOf(rows, 1), "matched"); assert.equal(placeOf(rows, 2), "matched");
  assert.equal(placeOf(rows, 3), "none");
  assert.equal(placeOf(rows, 4), "possible"); // a day after two identical 40 bills: shown, never settled
  assert.equal(placeOf(rows, 5), "possible"); // amount matches a bill with no exact day
  assert.equal(placeOf(rows, 6), "none"); assert.match(rows.find((r) => r.slip.md5 === "m6").why, /wages/);
  assert.equal(placeOf(rows, 7), "income"); assert.equal(placeOf(rows, 8), "notslip");
  assert.equal(placeOf(rows, 9), "possible"); assert.equal(placeOf(rows, 10), "possible");
  assert.equal(rows.find((r) => r.slip.md5 === "m9").group, rows.find((r) => r.slip.md5 === "m10").group);
  assert.equal(placeOf(rows, 11), "matched");
});

test("a slip a day off is only a possible match, and the extra days are counted", () => {
  const { rows, dayCounts } = classify({ slips: [slip(1, "2026-01-07", "250.50")], bills, payees: [] });
  assert.equal(rows[0].place, "possible"); assert.deepEqual(dayCounts, [1, 0, 0]);
});

test("one bill and two slips of its amount are shown together, not settled", () => {
  const { rows } = classify({ slips: [slip(1, "2026-01-06", "250.50"), slip(2, "2026-01-06", "250.50")], bills, payees: [] });
  assert.deepEqual(rows.map((r) => r.place), ["possible", "possible"]);
  assert.equal(rows[0].group, rows[1].group);
});

test("a second run keeps every answer and adds only what is new", () => {
  const slips = [slip(1, "2026-01-07", "999.00", "B"), slip(2, "2026-01-08", "998.00", "A")];
  const first = reviewRows(classify({ slips, bills, payees: [] }).rows);
  assert.deepEqual(first.map((r) => r.slip.payee), ["A", "B"]); // like payees sit together
  assert.ok(first.every((r) => r.isNew && r.answer === ""));
  const answers = new Map([["T1", { answer: "Personal", notes: "mine" }]]);
  const more = [...slips, slip(3, "2026-01-09", "997.00", "C")];
  const second = reviewRows(classify({ slips: more, bills, payees: [] }).rows, answers);
  assert.equal(second.length, 3);
  const t1 = second.find((r) => r.slip.key === "T1");
  assert.deepEqual([t1.answer, t1.notes, t1.isNew], ["Personal", "mine", false]);
  assert.deepEqual(second.filter((r) => r.isNew).map((r) => r.slip.key).sort(), ["T2", "T3"]);
  // an answered slip that has since found a bill still keeps its row and its answer
  const withBill = classify({ slips: [slip(1, "2026-01-06", "250.50")], bills, payees: [] }).rows;
  assert.equal(reviewRows(withBill, new Map([["T1", { answer: "Shelter", notes: "" }]])).length, 1);
});

test("suggestions come only from an unusual amount seen once each side", () => {
  const b = [bill("b1", "2026-01-05", 123.45, "Shop A"), bill("b2", "2026-01-06", 50, "Shop B")];
  const { rows } = classify({ slips: [slip(1, "2026-01-05", "123.45", "SHOP A CO LTD"), slip(2, "2026-01-06", "50.00", "SHOP B CO")], bills: b, payees: [] });
  const s = suggestPayees(rows, b);
  assert.equal(s.length, 2);
});

test("a near miss is still put to the person, because nothing about it has been vetted", () => {
  const rows = classify({ slips: [slip(2, "2026-01-06", "250.50", "A"), slip(3, "2026-01-06", "250.50", "B")], bills, payees: [] }).rows;
  assert.equal(reviewRows(rows).length, 0); // two slips on the bill's own day are shown together, not queued
  const solo = classify({ slips: [slip(1, "2026-01-07", "250.50")], bills, payees: [] }).rows;
  assert.equal(reviewRows(solo).length, 1);
});

test("a same-day same-amount match that does not look like the same business is held as possible", () => {
  const b = [bill("f1", "2026-02-01", 1000, "Petrol Stations"), bill("f2", "2026-02-02", 1000, "Pet Shop")];
  b[0].kind = "Fuel"; b[1].kind = "Food"; b[0].desc = "Fuel - diesel"; b[1].desc = "Dog biscuits";
  const { rows } = classify({ slips: [slip(1, "2026-02-01", "1000.00", "A PERSON", "LCA fuel - pickup"), slip(2, "2026-02-02", "1000.00", "A PERSON", "personal lunch")], bills: b, payees: [] });
  assert.equal(placeOf(rows, 1), "matched");
  assert.equal(placeOf(rows, 2), "possible");
  assert.match(rows.find((r) => r.slip.md5 === "m2").why, /not look like the same business/);
  assert.equal(reviewRows(rows).length, 1); // still put to the person
});
