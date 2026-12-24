import test from "node:test";
import assert from "node:assert/strict";
import { financialYearRange, queueRange } from "./financial-year.ts";

test("Thailand 2026 is the calendar year", () => assert.deepEqual(financialYearRange(2026, 1), { from: "2026-01-01", to: "2026-12-31" }));
test("Australia 2026 runs July to June", () => assert.deepEqual(financialYearRange(2026, 7), { from: "2026-07-01", to: "2027-06-30" }));
test("a leap February end", () => assert.deepEqual(financialYearRange(2023, 3), { from: "2023-03-01", to: "2024-02-29" }));
test("no range behaves as today", () => assert.deepEqual(queueRange({}, 1), { from: null, to: null }));
test("fy resolves from the start month", () => assert.deepEqual(queueRange({ fy: "2026" }, 7), { from: "2026-07-01", to: "2027-06-30" }));
test("explicit from/to win over fy", () => assert.deepEqual(queueRange({ fy: "2026", from: "2026-02-01" }, 1), { from: "2026-02-01", to: "2026-12-31" }));
test("junk is ignored", () => assert.deepEqual(queueRange({ fy: "abc", from: "x" }, 1), { from: null, to: null }));
