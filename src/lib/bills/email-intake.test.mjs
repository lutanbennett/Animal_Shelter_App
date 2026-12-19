import test from "node:test";
import assert from "node:assert/strict";
import { shelterKeyFromAddress, isInlineNoise, refusalReason } from "./email-intake.ts";

test("address -> shelter key", () => {
  assert.equal(shelterKeyFromAddress("bills.acme@cooperjaidee.org"), "acme");
  assert.equal(shelterKeyFromAddress("Bills.Test-Shelter-2@CooperJaidee.org"), "test-shelter-2");
  assert.equal(shelterKeyFromAddress("Vet <bills.acme@cooperjaidee.org>"), "acme");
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
import { looksLikeSlip } from "./email-intake.ts";
test("slip by subject", () => {
  assert.ok(looksLikeSlip("Payment slip for vet", false));
  assert.ok(looksLikeSlip("SLIP", false));
  assert.ok(looksLikeSlip("สลิปโอนเงิน", false));
  assert.ok(!looksLikeSlip("Packing slip 123", false));
  assert.ok(!looksLikeSlip("Invoice 44", false));
  assert.ok(!looksLikeSlip("slip", true));
  assert.ok(!looksLikeSlip("Slippers invoice", false));
  assert.ok(!looksLikeSlip(null, false));
});
