// Invented rows only. Run: node --test scripts/lib/slip-match-sheet.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { parseMatch, shapeOf, readSheet, planMatchLoad, planMove, checkGroups } from "./slip-match-sheet.mjs";
import { slipTag } from "./slip-load.mjs";
test("match shapes", () => {
  assert.deepEqual(parseMatch("192"), { blank: false, numbers: [192], part: false });
  assert.deepEqual(parseMatch(" 192 & 200 "), { blank: false, numbers: [192, 200], part: false });
  assert.deepEqual(parseMatch("793 (Part)"), { blank: false, numbers: [793], part: true });
  assert.equal(parseMatch("").blank, true);
  assert.equal(parseMatch("maybe 5"), null);
  assert.equal(shapeOf("1 & 2"), "N & N");
  assert.equal(shapeOf("x"), "other");
});
const rows = [
  { group: "Fuel", slipMd5: "a".repeat(32), slipAmount: 100, slipRef: "R1", match: "1 & 2", billNo: 1, billId: "b1" },
  { group: "Fuel", slipMd5: "", billNo: 2, billId: "b2" },
  { group: "Pay (X)", slipMd5: "s".repeat(32), slipAmount: 5, match: "3", billNo: 3, billId: "b3" },
  { group: "Fuel", slipMd5: "c".repeat(32), slipAmount: 10, match: "9", billNo: "", billId: "" },
  { group: "Fuel", slipMd5: "d".repeat(32), slipAmount: 10, match: "huh", billNo: "", billId: "" },
  { group: "Fuel", slipMd5: "e".repeat(32), slipAmount: 10, match: "", billNo: "", billId: "" },
];
test("read: ids by bill number, salary skipped, unknowns listed", () => {
  const r = readSheet(rows);
  assert.equal(r.slips.length, 1);
  assert.deepEqual(r.slips[0].billIds, ["b1", "b2"]);
  assert.equal(r.skipped.salary, 1);
  assert.equal(r.unreadable.length, 2);
});
const state = new Map([["b1", { voided: false, amount: 60 }], ["b2", { voided: false, amount: 40 }], ["b3", { voided: true, amount: 1 }]]);
test("plan: one row per bill; partial run resumes; elsewhere is left; voided skipped", () => {
  const { slips } = readSheet(rows);
  const p = planMatchLoad({ slips, billState: state });
  assert.equal(p.loads.length, 2); assert.ok(p.loads.every((l) => l.both));
  const half = planMatchLoad({ slips, billState: state, heldByTag: new Map([[slipTag("a".repeat(32)), new Set(["b1"])]]) });
  assert.deepEqual(half.loads.map((l) => l.billId), ["b2"]);
  assert.equal(planMatchLoad({ slips, billState: state, heldByTag: new Map([[slipTag("a".repeat(32)), new Set(["b9"])]]) }).counts.alreadyFiled, 1);
  const v = planMatchLoad({ slips: [{ ...slips[0], billIds: ["b3"] }], billState: state });
  assert.equal(v.counts.skipped["a bill is voided"], 1);
});
test("groups add up both ways; part groups apart", () => {
  const { slips } = readSheet(rows);
  assert.equal(checkGroups({ slips, billState: state }).ok, 1);
  const off = new Map([["b1", { amount: 60 }], ["b2", { amount: 50 }]]);
  assert.equal(checkGroups({ slips, billState: off }).off.length, 1);
  const part = [{ ...slips[0], part: true }];
  assert.equal(checkGroups({ slips: part, billState: new Map([["b1", { amount: 80 }], ["b2", { amount: 50 }]]) }).part.length, 1);
});
test("a held-back bill is never filed", () => {
  const { slips } = readSheet(rows);
  const p = planMatchLoad({ slips, billState: state, leaveBills: new Set(["b2"]) });
  assert.equal(p.loads.length, 0);
  assert.equal(p.counts.skipped["a bill is held back to be matched again"], 1);
});
test("move: only the slip matched to the new bill and filed on the old one; repeatable", () => {
  const slips = [{ md5: "f".repeat(32), billIds: ["new"] }];
  const tag = slipTag("f".repeat(32));
  const args = (held) => ({ slips, fromId: "old", toId: "new", heldByTag: new Map([[tag, new Set(held)]]) });
  assert.deepEqual(planMove(args(["old"])), { md5: "f".repeat(32) });
  assert.deepEqual(planMove(args(["new"])), { done: true });
  assert.ok(planMove(args([])).problem);
  assert.ok(planMove(args(["old", "new"])).problem);
  assert.ok(planMove({ ...args(["old"]), fromId: undefined }).problem);
});
