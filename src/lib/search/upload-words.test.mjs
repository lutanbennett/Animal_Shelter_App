import { test } from "node:test";
import assert from "node:assert/strict";
import { readUploadWords } from "./upload-words.ts";

const today = "2026-12-31";
const animals = [
  { id: "a", names: ["Chao Guay", null] },
  { id: "b", names: ["Chao Guay"] },
  { id: "c", names: ["Chao Guay"] },
  { id: "p", names: ["Panda", "แพนด้า"] },
];
const suppliers = [
  { id: "siri", names: ["Siri Animal Hospital"] },
  { id: "ptt", names: ["PTT Station Co., Ltd."] },
];
const read = (text) => readUploadWords(text, { today, animals, suppliers });

test("the 30 December sentence", () => {
  assert.deepEqual(read("It's from Siri Hospital. 28/10/26 Chao Guay 2"), { date: "2026-10-28", amount: undefined, animals: ["a", "b", "c"], suppliers: ["siri"] });
});
test("nothing that matches", () => {
  assert.deepEqual(read("here is the file for the dog"), { date: undefined, amount: undefined, animals: [], suppliers: [] });
});
test("one animal, amount with a unit, month written out", () => {
  assert.deepEqual(read("Panda 1,250 baht 3 October"), { date: "2026-10-03", amount: "1250", animals: ["p"], suppliers: [] });
});
test("Thai, with a Buddhist year in Thai digits", () => {
  const got = read("แพนด้า ๒๘/๑๐/๒๕๖๙ ๕๐๐ บาท");
  assert.deepEqual([got.date, got.amount, got.animals], ["2026-10-28", "500", ["p"]]);
});
test("a bare number is not an amount, two amounts are none", () => {
  assert.equal(read("Panda 2").amount, undefined);
  assert.equal(read("500 baht and 700 baht").amount, undefined);
});
test("two dates are not one date", () => {
  assert.equal(read("1/10/26 and 5/10/26").date, undefined);
});
test("a date on its own beside the name", () => {
  assert.equal(read("Chao Guay 28/10/26").date, "2026-10-28");
});
