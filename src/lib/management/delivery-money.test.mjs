import { test } from "node:test";
import assert from "node:assert/strict";
import { moneyTotals } from "./delivery-money.ts";

const row = (price, total, state = "waiting") => ({ delivery_id: "d", receipt_id: "r", price, total, state });

test("no bill and no card says nothing", () => assert.equal(moneyTotals([row(null, null, null)]), null));
test("priced lines are set against the total", () => {
  const t = moneyTotals([row("80", "100"), row(15, "100")]);
  assert.deepEqual([t.amount, t.linesCost, t.difference, t.unpricedLines], [100, 95, 5, 0]);
});
test("an unpriced line stops the check", () => {
  const t = moneyTotals([row(80, 100, "billed"), row(null, 100, "billed")]);
  assert.deepEqual([t.difference, t.unpricedLines, t.state], [null, 1, "billed"]);
});
