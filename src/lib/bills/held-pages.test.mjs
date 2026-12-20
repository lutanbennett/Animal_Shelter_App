import test from "node:test";
import assert from "node:assert/strict";
import { heldPagesByBill } from "./held-pages.ts";

test("asks nothing while storage works", async () => {
  let calls = 0;
  const m = await heldPagesByBill(["a", "b"], true, async () => { calls++; return 1; });
  assert.equal(calls, 0); assert.equal(m.size, 0);
});
test("every bill past forty is asked and shown", async () => {
  const ids = Array.from({ length: 100 }, (_, i) => "b" + i);
  let calls = 0;
  const m = await heldPagesByBill(ids, false, async (id) => { calls++; return id === "b99" ? 2 : 0; });
  assert.equal(calls, 100); assert.equal(m.get("b99"), 2); assert.equal(m.size, 1);
});
test("a failed ask or null counts as nothing held, and repeats are asked once", async () => {
  let calls = 0;
  const m = await heldPagesByBill(["a", "a", "b"], false, async (id) => { calls++; if (id === "b") throw new Error("x"); return null; });
  assert.equal(calls, 2); assert.equal(m.size, 0);
});
