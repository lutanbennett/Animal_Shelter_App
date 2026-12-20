import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { heldBillTarget } from "./held-bill-owner.ts";

const card = (over = {}) => ({ id: "c1", bill_id: null, rejected_at: null, ...over });
const bill = (over = {}) => ({ id: "b1", voided_at: null, ...over });

test("a waiting card keeps its photo on the card", () => {
  assert.deepEqual(heldBillTarget({ type: "bill_inbox", id: "c1" }, card(), null), { kind: "card", id: "c1", reason: "card" });
});
test("a card finished into a bill: the photo follows it to the bill", () => {
  assert.deepEqual(heldBillTarget({ type: "bill_inbox", id: "c1" }, card({ bill_id: "b1" }), bill()), { kind: "bill", id: "b1", reason: "followed_card" });
});
test("a rejected card: filed on the rejected card", () => {
  assert.deepEqual(heldBillTarget({ type: "bill_inbox", id: "c1" }, card({ rejected_at: "2026-12-01" }), null), { kind: "card", id: "c1", reason: "rejected_card" });
});
test("a voided bill still takes its photo", () => {
  assert.deepEqual(heldBillTarget({ type: "bill", id: "b1" }, null, bill({ voided_at: "2026-12-01" })), { kind: "bill", id: "b1", reason: "voided_bill" });
  assert.deepEqual(heldBillTarget({ type: "bill_inbox", id: "c1" }, card({ bill_id: "b1" }), bill({ voided_at: "2026-12-01" })), { kind: "bill", id: "b1", reason: "voided_bill" });
});
test("a card or bill that is gone is reported, never filed elsewhere", () => {
  assert.deepEqual(heldBillTarget({ type: "bill_inbox", id: "c1" }, null, null), { kind: "gone", what: "card" });
  assert.deepEqual(heldBillTarget({ type: "bill", id: "b1" }, null, null), { kind: "gone", what: "bill" });
  assert.deepEqual(heldBillTarget({ type: "bill_inbox", id: "c1" }, card({ bill_id: "b1" }), null), { kind: "gone", what: "bill" });
});

// The route holds only a bill's or card's own photo, after every present check, and leaves slips, visit bills and repayments as they were.
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
test("the route holds only the bill and card photo, after the checks, in the Drive step's catch", () => {
  const route = read("../../app/api/bills/[kind]/[id]/route.ts");
  const up = read("../bills/upload.ts");
  assert.ok(route.indexOf("refuseUnlessAllowed(") < route.indexOf("readBillFile(request)"));
  assert.ok(route.indexOf("readBillFile(request)") < route.indexOf("return fileBillPhoto("));
  assert.match(route, /wanted === null && \(owner === "bill" \|\| owner === "bill_inbox"\)/);
  assert.match(up, /if \(!holds \|\| purpose !== "bill" \|\| \(owner !== "bill" && owner !== "bill_inbox"\) \|\| !holdableUpload\(err\)\) throw err;/);
  assert.ok(up.indexOf("ensureBillsFolder(drive") < up.indexOf("holdBillPhoto(supabase"));
  assert.match(up, /held_files\.full" : "held_files\.expired"/);
  assert.match(up, /status: 503/);
  assert.match(up, /await markUploadConnected\(\);/);
});
