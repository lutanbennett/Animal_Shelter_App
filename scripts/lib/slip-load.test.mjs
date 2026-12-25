// Invented rows only. Run: node --test scripts/lib/slip-load.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { planSlipLoad, slipTag } from "./slip-load.mjs";
const bills = [{ id: "b1", date: "2026-01-05", amount: 111.11, supplierId: "", kind: "", place: "", desc: "", coversMonth: "" }, { id: "b2", date: "2026-01-06", amount: 222.22, supplierId: "", kind: "", place: "", desc: "", coversMonth: "" }];
const slip = (md5, amount, date, txn) => ({ key: md5, md5, amount, date, payee: "Shop", note: "", bank: "kbank", txn });
test("a same-day same-amount slip loads once; a second run adds nothing", () => {
  const slips = [slip("aaaaaaaaaaaa", "111.11", "2026-01-05", "012345678901ABC1234"), slip("bbbbbbbbbbbb", "999.00", "2026-01-05", "")];
  const first = planSlipLoad({ slips, bills });
  assert.equal(first.loads.length, 1);
  assert.equal(first.counts.unmatched, 1);
  const again = planSlipLoad({ slips, bills, heldRefs: new Set([first.loads[0].ref]) });
  assert.equal(again.loads.length, 0);
  assert.equal(again.counts.alreadyThere, 1);
});
test("a slip with no reference is found again by its file tag", () => {
  const slips = [slip("cccccccccccc", "222.22", "2026-01-06", "")];
  const first = planSlipLoad({ slips, bills });
  assert.equal(first.counts.noReference, 1);
  assert.equal(planSlipLoad({ slips, bills, heldTags: new Set([slipTag("cccccccccccc")]) }).loads.length, 0);
});
