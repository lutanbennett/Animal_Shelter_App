import test from "node:test";
import assert from "node:assert/strict";
import { splitReceiptLine, countSplits } from "./lib/bills-receipt-columns.mjs";

const HI = "Hi-Life cat/dog food 400 g 6 @35 = 210, 8 @35 = 280, 10 @35 = 350, 4 @35 = 140; gross 980 less discounts 315";

test("the Hi-Life sentence splits into four lines with the discount recorded", () => {
  const r = splitReceiptLine(HI, 665);
  assert.equal(r.split, true);
  assert.deepEqual(r.lines.map((l) => l.qty), [6, 8, 10, 4]);
  assert.ok(r.lines.every((l) => l.price === 35 && l.weight === 400 && l.unit === "g" && l.product === "Hi-Life cat/dog food" && l.source === "extracted"));
  assert.equal(r.gross, 980); assert.equal(r.discount, 315);
  assert.equal(r.description, HI); // original wording kept
});

test("a single pack line splits", () => {
  const r = splitReceiptLine("kibble 20 kg x7 @450 = 3150", 3150);
  assert.equal(r.lines.length, 1); assert.equal(r.lines[0].qty, 7); assert.equal(r.lines[0].weight, 20);
});

test("lots that do not add up are left whole and flagged, not guessed", () => {
  const r = splitReceiptLine("Hi-Life cat/dog food 400 g 6 @35 = 210, 8 @35 = 280; gross 999 less discounts 100", 899);
  assert.equal(r.split, false); assert.equal(r.flag, "figuresDisagree"); assert.deepEqual(r.lines, []);
});

test("prose it cannot read stays whole", () => {
  const r = splitReceiptLine("assorted vet supplies for the month", 500);
  assert.equal(r.split, false); assert.equal(r.flag, "noSizeOrProduct");
});

test("countSplits counts, never quoting", () => {
  assert.deepEqual(countSplits([[HI, 665], ["words", 1]]), { split: 1, lines: 4, whole: 1, flags: { noSizeOrProduct: 1 } });
});
