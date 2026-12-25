// Invented rows only. Run: node --test scripts/lib/slip-load.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { planSlipLoad, slipTag, holdersByRef } from "./slip-load.mjs";
const bills = [{ id: "b1", date: "2026-01-05", amount: 111.11, supplierId: "", kind: "", place: "", desc: "", coversMonth: "" }, { id: "b2", date: "2026-01-06", amount: 222.22, supplierId: "", kind: "", place: "", desc: "", coversMonth: "" }];
const slip = (md5, amount, date, txn) => ({ key: md5, md5, amount, date, payee: "Shop", note: "", bank: "kbank", txn });
test("a same-day same-amount slip loads once; a second run adds nothing", () => {
  const slips = [slip("aaaaaaaaaaaa", "111.11", "2026-01-05", "012345678901ABC1234"), slip("bbbbbbbbbbbb", "999.00", "2026-01-05", "")];
  const first = planSlipLoad({ slips, bills });
  assert.equal(first.loads.length, 1);
  assert.equal(first.counts.unmatched, 1);
  const again = planSlipLoad({ slips, bills, heldRefs: holdersByRef([{ slip_ref: first.loads[0].ref, file_name: `x - ${slipTag("aaaaaaaaaaaa")}.jpg` }]) });
  assert.equal(again.loads.length, 0);
  assert.equal(again.counts.alreadyThere, 1);
});
test("a slip with no reference is found again by its file tag", () => {
  const slips = [slip("cccccccccccc", "222.22", "2026-01-06", "")];
  const first = planSlipLoad({ slips, bills });
  assert.equal(first.counts.noReference, 1);
  assert.equal(planSlipLoad({ slips, bills, heldTags: new Set([slipTag("cccccccccccc")]) }).loads.length, 0);
});
const REF = "012345678901ABC1234";
const pair = [slip("aaaaaaaaaaaa", "731.17", "2026-01-05", REF), slip("dddddddddddd", "731.17", "2026-01-05", REF)];
const twoBills = [{ id: "b1", date: "2026-01-05", amount: 731.17, supplierId: "", kind: "", place: "", desc: "", coversMonth: "" }];
test("a shared-reference pair: A written, rerun brings B back with keepBoth; A is not redone", () => {
  const held = holdersByRef([{ slip_ref: "012345678901ABC1234", file_name: `2026-01-05 - Payment slip - ${slipTag("aaaaaaaaaaaa")}.jpg` }]);
  const again = planSlipLoad({ slips: pair, bills: twoBills, heldRefs: held });
  const ids = again.loads.map((l) => l.slip.md5);
  assert.ok(!ids.includes("aaaaaaaaaaaa"));
  assert.ok(ids.includes("dddddddddddd"));
  assert.equal(again.loads.find((l) => l.slip.md5 === "dddddddddddd").keepBoth, true);
});
test("a slip already filed through the app (reference, no tag) is not filed again", () => {
  const held = holdersByRef([{ slip_ref: "012345678901ABC1234", file_name: "2026-01-05 - Payment slip - IMG_1.jpg" }]);
  const r = planSlipLoad({ slips: [pair[0]], bills: twoBills, heldRefs: held });
  assert.equal(r.loads.length, 0);
  assert.equal(r.counts.alreadyThere, 1);
});
test("a first run files both images of a shared reference, the second keeping both", () => {
  const r = planSlipLoad({ slips: pair, bills: twoBills });
  assert.equal(r.loads.length, 2);
  assert.deepEqual(r.loads.map((l) => l.keepBoth), [false, true]);
  assert.equal(r.loads[0].billId, r.loads[1].billId);
});
