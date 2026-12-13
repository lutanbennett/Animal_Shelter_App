import { test } from "node:test";
import assert from "node:assert/strict";
import { rememberedFor } from "./remembered.ts";

test("keeps one value per key until it expires, and never keeps a non-answer", async () => {
  let t = 0;
  let reads = 0;
  const store = rememberedFor(100, () => t);
  const read = (value) => async () => (reads++, value === undefined ? null : { value });

  assert.equal(await store.get("a", read("one")), "one");
  assert.equal(await store.get("a", read("two")), "one");
  assert.equal(await store.get("b", read("other")), "other");
  t = 101;
  assert.equal(await store.get("a", read("two")), "two");
  assert.equal(await store.get("c", read(undefined)), null);
  assert.equal(await store.get("c", read(null)), null); // a kept "no logo"
  assert.equal(await store.get("c", read("late")), null);
  assert.equal(reads, 5);
  store.forget("c");
  assert.equal(await store.get("c", read("new")), "new");
});
