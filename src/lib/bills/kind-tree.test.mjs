import { test } from "node:test";
import assert from "node:assert/strict";
import { ancestorIds, descendantIds, labelPath, treeOrder } from "./kind-tree.ts";

const k = (id, parentId, label = id) => ({ id, parentId, label });
// ops > medical > drugs, plus food on its own.
const three = [k("drugs", "medical"), k("ops", null), k("food", null), k("medical", "ops")];

test("a three-level tree lists parent first, with depth", () => {
  assert.deepEqual(treeOrder(three).map((x) => [x.id, x.depth]), [["ops", 0], ["medical", 1], ["drugs", 2], ["food", 0]]);
});

test("a move that makes three levels", () => {
  const moved = three.map((x) => (x.id === "food" ? { ...x, parentId: "drugs" } : x));
  assert.deepEqual(labelPath(moved, "food"), ["ops", "medical", "drugs", "food"]);
});

test("the Under choices can leave out a kind and everything below it", () => {
  assert.deepEqual([...descendantIds(three, "ops")].sort(), ["drugs", "medical"]);
  assert.deepEqual(ancestorIds(three, "drugs"), ["medical", "ops"]);
});

test("a cleared parent is top level", () => {
  const cleared = three.map((x) => (x.id === "medical" ? { ...x, parentId: null } : x));
  assert.deepEqual(labelPath(cleared, "drugs"), ["medical", "drugs"]);
});

test("a loop in the data does not hang", () => {
  const loop = [k("a", "b"), k("b", "a")];
  assert.deepEqual(ancestorIds(loop, "a"), ["b"]);
  assert.equal(treeOrder(loop).length, 2);
});
