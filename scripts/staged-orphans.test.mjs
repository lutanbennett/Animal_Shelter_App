import test from "node:test";
import assert from "node:assert/strict";
import { classifyStaged } from "./lib/staged-orphans.mjs";

const now = Date.parse("2026-12-05T00:00:00Z");
const day = (n) => new Date(now - n * 86_400_000).toISOString();

test("old unreferenced file is an orphan", () => {
  const r = classifyStaged([{ id: "a", createdTime: day(40) }], [], now);
  assert.equal(r.orphans.length, 1);
  assert.equal(r.orphans[0].ageDays, 40);
});
test("a file a row points at is never listed, however old", () => {
  const r = classifyStaged([{ id: "a", createdTime: day(400) }], ["a"], now);
  assert.equal(r.orphans.length, 0);
  assert.equal(r.referenced, 1);
});
test("a young file is kept", () => {
  const r = classifyStaged([{ id: "a", createdTime: day(3) }], [], now);
  assert.equal(r.orphans.length, 0);
  assert.equal(r.young, 1);
});
test("no readable date means keep", () => {
  assert.equal(classifyStaged([{ id: "a" }, { id: "b", createdTime: "junk" }], [], now).orphans.length, 0);
});
