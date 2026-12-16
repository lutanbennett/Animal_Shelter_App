import test from "node:test";
import assert from "node:assert/strict";
import { shelterKeyFromAddress, isInlineNoise, refusalReason } from "./email-intake.ts";

test("address -> shelter key", () => {
  assert.equal(shelterKeyFromAddress("bills.lanna@cooperjaidee.org"), "lanna");
  assert.equal(shelterKeyFromAddress("Bills.Test-Shelter-2@CooperJaidee.org"), "test-shelter-2");
  assert.equal(shelterKeyFromAddress("Vet <bills.lanna@cooperjaidee.org>"), "lanna");
  assert.equal(shelterKeyFromAddress("bills@cooperjaidee.org"), null);
  assert.equal(shelterKeyFromAddress("bills.a.b@x.org"), null);
  assert.equal(shelterKeyFromAddress(null), null);
});
test("inline noise", () => {
  assert.ok(isInlineNoise({ disposition: "inline", mimeType: "image/png", size: 500 }));
  assert.ok(!isInlineNoise({ disposition: "attachment", mimeType: "image/png", size: 500 }));
  assert.ok(!isInlineNoise({ disposition: "inline", mimeType: "image/jpeg", size: 900000 }));
});
test("refusal reason", () => {
  assert.equal(refusalReason(1, [], 1), null);
  assert.match(refusalReason(0, [], 0), /no attachment/);
  assert.equal(refusalReason(0, ["a.", "b."], 2), "a. b.");
});
