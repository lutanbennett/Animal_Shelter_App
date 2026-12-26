import test from "node:test";
import assert from "node:assert/strict";
const { parseCorrections, sheetDate, sameDate, voidPairing, animalMove, respread, datedFollowers, doubledSql, LEAVE_ALONE } = await import("./lib/bill-corrections.mjs");
// Every row, id and figure here is invented.
const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
const csv = [
  '\uFEFF"bill no","photo","what","on the bill","on the receipt","bill status","how sure","decision"',
  '"10","a.jpg","amount","500","450","loaded","sure","APPROVED by Lutan"',
  '"11","b.jpg","date differs","01/02/2025","03/02/2025","loaded","sure","APPROVED, re-read"',
  '"12","c.jpg","date missing or partial","not legible","2025","loaded","check","not sure yet"',
  '"106","d.jpg","date differs","04/10/2024","04/09/2024","held","check","APPROVED but on the leave list"',
  `"50 (X)","","doubled bill","300: void loaded copy ${A}","keep typed bill ${B}, give it receipt no. 123456","loaded","sure","APPROVED"`,
  '"60","e.jpg","animal","R-0001 Dog (big)","R-0002 Dog (small)","loaded","sure","APPROVED"',
].join("\r\n");

test("only APPROVED rows are corrections, and the leave list is marked whatever the decision says", () => {
  const rows = parseCorrections(csv);
  assert.deepEqual(rows.map((r) => [r.billNo, r.kind, r.approved, r.leave]), [
    ["10", "amount", true, false], ["11", "date", true, false], ["12", "date", false, false], ["106", "date", true, true], ["50 (X)", "doubled", true, false], ["60", "animal", true, false],
  ]);
  assert.equal(rows[4].sheetBill, "50");
  for (const n of ["21", "106", "165", "228", "886"]) assert.ok(LEAVE_ALONE.has(n));
});

test("a date carries its precision: day, month, year or none, shaped as the bills table holds it", () => {
  assert.deepEqual(sheetDate("5/7/2024"), { precision: "day", bill_date: "2024-07-05", bill_period: null });
  assert.deepEqual(sheetDate("09/2025"), { precision: "month", bill_date: null, bill_period: "2025-09-01" });
  assert.deepEqual(sheetDate("2025"), { precision: "year", bill_date: null, bill_period: "2025-01-01" });
  assert.deepEqual(sheetDate("not legible"), { precision: "none", bill_date: null, bill_period: null });
  assert.equal(sheetDate("31/02/2025"), null);
  assert.equal(sheetDate("13/2025"), null);
  assert.ok(sameDate(sheetDate("10/2025"), { precision: "month", bill_date: null, bill_period: "2025-10-01" }));
  assert.ok(!sameDate(sheetDate("10/2025"), sheetDate("01/10/2025")));
});

test("an amount change re-splits the lines so they still add up to the new total", () => {
  assert.deepEqual(respread([{ id: "l1", amount: 103 }], 98), [{ id: "l1", from: 103, to: 98 }]);
  const lines = [{ id: "a", amount: 1000 }, { id: "b", amount: 150 }, { id: "c", amount: -300 }];
  const r = respread(lines, 890);
  assert.deepEqual(r, [{ id: "a", from: 1000, to: 1040 }]);
  const after = lines.map((l) => r.find((x) => x.id === l.id)?.to ?? l.amount);
  assert.equal(after.reduce((n, x) => n + x, 0), 890);
  assert.equal(respread([{ id: "a", amount: 10 }, { id: "b", amount: 5 }], -100), null, "no line may go below zero");
  assert.deepEqual(respread([{ id: "a", amount: 0.1 }, { id: "b", amount: 0.2 }], 0.4), [{ id: "b", from: 0.2, to: 0.3 }], "counted in cents, no float drift");
});

test("a doubled bill pairs the loaded copy (voided) with the typed bill (kept, given the receipt number)", () => {
  const row = parseCorrections(csv)[4];
  assert.deepEqual(voidPairing(row), { loaded: A, typed: B, receipt: "123456", amount: 300 });
  assert.equal(voidPairing({ before: `void ${A}`, after: `keep ${A}, receipt no. 1` }), null, "a bill is never its own duplicate");
  const sql = doubledSql({ loaded: A, typed: B, receipt: "123456", reason: "r" });
  assert.ok(sql.indexOf(`duplicate_of = '${B}' where id = '${A}' and voided_at is null`) > 0);
  assert.ok(sql.indexOf("voided_at = now()") < sql.indexOf("invoice_number"), "void first, then the receipt number");
});

test("an animal row names the two residents", () => {
  assert.deepEqual(animalMove(parseCorrections(csv)[5]), { from: "R-0001", to: "R-0002" });
});

test("a date change moves what sat on the old day, and makes a question of anything shared or a day becoming a month", () => {
  const oldDate = sheetDate("01/02/2025"), newDate = sheetDate("03/02/2025");
  const visits = [{ id: "v1", day: "2025-02-01", otherBills: 0 }, { id: "v2", day: "2025-01-15", otherBills: 0 }, { id: "v3", day: "2025-02-01", otherBills: 1 }];
  const deliveries = [{ id: "d1", bill_date: "2025-02-01", otherBills: 0 }];
  const r = datedFollowers({ visits, deliveries, oldDate, newDate });
  assert.deepEqual(r.move, { visits: ["v1"], deliveries: ["d1"] });
  assert.equal(r.questions.length, 1);
  assert.match(r.questions[0], /v3/);
  const m = datedFollowers({ visits: [visits[0]], deliveries: [], oldDate, newDate: sheetDate("02/2025") });
  assert.deepEqual(m.move.visits, []);
  assert.equal(m.questions.length, 1);
  assert.deepEqual(datedFollowers({ visits, deliveries, oldDate: sheetDate("02/2025"), newDate }), { move: { visits: [], deliveries: [] }, questions: [] }, "a bill with no day made no dated visit");
});
