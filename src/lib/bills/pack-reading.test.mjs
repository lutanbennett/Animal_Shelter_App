import test from "node:test";
import assert from "node:assert/strict";
import { readPackText } from "./pack-reading.mjs";

test("reads size, unit and count off a typed description", () => {
  assert.deepEqual(readPackText("Lucky Dog 20kg x 7"), { size: 20, unit: "kg", count: 7 });
  assert.deepEqual(readPackText("Lucky Dog 20 kg x7"), { size: 20, unit: "kg", count: 7 });
  assert.deepEqual(readPackText("Cat food 400 g"), { size: 400, unit: "g", count: 1 });
});
test("offers nothing for words in the way or no size", () => {
  assert.equal(readPackText("Lucky Dog"), null);
  assert.equal(readPackText("Lucky Dog 20kg bag delivered"), null);
  assert.equal(readPackText(""), null);
});
