import test from "node:test";
import assert from "node:assert/strict";
import { redDetail } from "./alert-detail.ts";

test("red detail appends how long the check has been red", () => {
  assert.equal(redDetail("Drive unreachable", 3, 15), "Drive unreachable (red for 3 checks in a row, about 45 minutes)");
});
test("one run is singular", () => {
  assert.match(redDetail("x", 1, 15), /red for 1 check in a row/);
});
test("no count leaves the text alone; no reason still reads", () => {
  assert.equal(redDetail("x", null, 15), "x");
  assert.equal(redDetail("x", 0, 15), "x");
  assert.match(redDetail(null, 2, 15), /^No reason given\. \(red for 2/);
});
