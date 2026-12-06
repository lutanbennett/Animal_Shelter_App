import test from "node:test";
import assert from "node:assert/strict";
import { enclosureCodeFrom } from "./links.ts";

test("an enclosure short code is recognised, so /e/E12 resolves", () => {
  assert.equal(enclosureCodeFrom("E12"), "E12");
  assert.equal(enclosureCodeFrom("e007"), "E7");
  assert.equal(enclosureCodeFrom("E"), null);
  assert.equal(enclosureCodeFrom("Ed"), null);
  assert.equal(enclosureCodeFrom("0b5f6c3a-1d2e-4f50-9a7b-3c4d5e6f7a8b"), null);
});
