import test from "node:test";
import assert from "node:assert/strict";
import { judge, changedShare } from "./lib/backlog-reformat.mjs";

const data = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`i${i}`, [{ id: "t1", text: "x" + i, state: "buildable" }]]));
const one = JSON.stringify(data, null, 1) + "\n";
const two = JSON.stringify(data, null, 2) + "\n";
const F = "docs/backlog-tasks.json";

test("a one-space file edited a little passes", () => {
  assert.deepEqual(judge(F, one, one.replace("x5", "y5")), []);
});
test("the real failure: a 2-space re-indent is refused twice over", () => {
  const f = judge(F, one, two);
  assert.equal(f.length, 2);
  assert.match(f[0], /one-space/);
  assert.match(f[1], /rewrite/);
});
test("a small file changed wholesale is not a rewrite", () => {
  assert.deepEqual(judge("docs/backlog-names.json", "{\n \"a\": 1\n}\n", "{\n \"b\": 2\n}\n"), []);
});
test("a new file has nothing to compare with", () => {
  assert.deepEqual(judge(F, null, one), []);
});
test("changedShare counts lines absent from the other side", () => {
  assert.equal(changedShare("a\nb\nc\nd", "a\nb\nc\ne").changed, 1);
});
