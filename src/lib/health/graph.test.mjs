import test from "node:test";
import assert from "node:assert/strict";
import { graphModel, pctText } from "./graph.ts";

const p = (day, total) => ({ day, total });
test("a gap breaks the line and is never a zero", () => {
  const m = graphModel([p("2026-12-01", 5), p("2026-12-02", 6), p("2026-12-05", 9)]);
  assert.equal(m.runs.length, 2);
  assert.equal(m.dots.length, 3);
  assert.equal(m.span, 5);
  assert.ok(m.dots.every((d) => d.total !== 0));
  assert.equal(m.direction, "up");
});
test("a real zero day is drawn at the bottom and joins the line", () => {
  const m = graphModel([p("2026-12-01", 4), p("2026-12-02", 0), p("2026-12-03", 4)]);
  assert.equal(m.runs.length, 1);
  assert.equal(m.direction, "flat");
  assert.equal(m.pct, 0);
});
test("one point: no arrow, no percentage, not enough", () => {
  const m = graphModel([p("2026-12-01", 7)]);
  assert.equal(m.enough, false);
  assert.equal(m.direction, null);
  assert.equal(m.pct, null);
  assert.equal(m.runs.length, 1);
});
test("first value zero: arrow, no percentage", () => {
  const m = graphModel([p("2026-12-01", 0), p("2026-12-02", 3)]);
  assert.equal(m.direction, "up");
  assert.equal(m.pct, null);
});
test("a fall, and no points", () => {
  assert.equal(graphModel([p("2026-12-01", 10), p("2026-12-02", 5)]).pct, -50);
  assert.equal(graphModel([]).runs.length, 0);
});
test("pctText", () => {
  assert.equal(pctText(12.5), "+12.5%");
  assert.equal(pctText(-50), "-50%");
  assert.equal(pctText(0), "0%");
});
