import test from "node:test";
import assert from "node:assert/strict";
import { dailyBudget, neuronsOf, nextUtcMidnight, overBudget, recordSpend, spentHere } from "./daily-limit.ts";

test("no budget set means no limit", () => {
  assert.equal(dailyBudget({}), null);
  assert.equal(overBudget({}, 1e9), false);
  assert.equal(dailyBudget({ ASSISTANT_LLM_DAILY_NEURONS: "abc" }), null);
});

test("neurons come from tokens at the published rates, which are settings", () => {
  const u = { inputTokens: 8200, outputTokens: 250 };
  assert.ok(Math.abs(neuronsOf(u, {}) - (8200 * 5.5 + 250 * 36.4) / 1000) < 1e-9);
  assert.equal(neuronsOf({ inputTokens: 1_000_000, outputTokens: 0 }, { ASSISTANT_LLM_NEURONS_IN_PER_M: "100" }), 100);
});

test("over the budget stops, under it asks", () => {
  const env = { ASSISTANT_LLM_DAILY_NEURONS: "6000" };
  assert.equal(overBudget(env, 5999), false);
  assert.equal(overBudget(env, 6000), true);
});

test("the tally turns over at 00:00 UTC", () => {
  const t = Date.parse("2026-12-20T23:59:00Z");
  recordSpend(10, t);
  recordSpend(5, t);
  assert.equal(spentHere(t), 15);
  assert.equal(spentHere(t + 120_000), 0);
  assert.equal(nextUtcMidnight(t), Date.parse("2026-12-21T00:00:00Z"));
});
