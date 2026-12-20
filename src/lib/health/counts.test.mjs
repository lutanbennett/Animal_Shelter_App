import test from "node:test";
import assert from "node:assert/strict";
import * as m from "./counts.ts";

test("a gap stays a gap: absent days are not zeros", () => {
  const h = m.historiesFrom([{ shelter_id: "a", day: "2026-12-03", total: 4 }, { shelter_id: "a", day: "2026-12-01", total: 2 }]);
  assert.deepEqual(h[0].points, [{ day: "2026-12-01", total: 2 }, { day: "2026-12-03", total: 4 }]);
});
test("malformed rows are dropped, not zeroed", () => {
  assert.equal(m.historiesFrom([{ shelter_id: "a", day: "x", total: 1 }, { shelter_id: "a", day: "2026-12-01", total: null }]).length, 0);
});
test("trend: fewer than two points, zero first value, normal", () => {
  assert.deepEqual(m.trend([{ day: "2026-12-01", total: 5 }]), { direction: null, pct: null });
  assert.deepEqual(m.trend([{ day: "d1", total: 0 }, { day: "d2", total: 3 }]), { direction: "up", pct: null });
  assert.deepEqual(m.trend([{ day: "d1", total: 8 }, { day: "d2", total: 6 }]), { direction: "down", pct: -25 });
  assert.deepEqual(m.trend([{ day: "d1", total: 4 }, { day: "d2", total: 4 }]), { direction: "flat", pct: 0 });
});
test("counts keep overlap keys as keys", () => {
  assert.equal(m.countsFrom([{ shelter_id: "a", queue: "overlap.x", waiting: 3 }])[0].byQueue["overlap.x"], 3);
});
test("own history", () => { assert.equal(m.ownHistoryFrom([{ day: "2026-12-01", total: 1 }])[0].total, 1); });
