import { test } from "node:test";
import assert from "node:assert/strict";
import { ensureHoldingFolder } from "./holding-folder.ts";

const deps = (start, winner) => {
  const made = [];
  return {
    made,
    read: async () => start,
    createFolder: async (name, parent) => (made.push([name, parent]), { id: "new" }),
    saveIfUnset: async (id) => winner ?? id,
  };
};

test("a recorded folder is reused and nothing is made", async () => {
  const d = deps("old");
  assert.equal(await ensureHoldingFolder("alpha", "root", d), "old");
  assert.equal(d.made.length, 0);
});

test("the first use makes one under the platform folder", async () => {
  const d = deps(null);
  assert.equal(await ensureHoldingFolder("alpha", "root", d), "new");
  assert.deepEqual(d.made, [["Holding - alpha", "root"]]);
});

test("a lost race returns the folder already recorded", async () => {
  assert.equal(await ensureHoldingFolder("alpha", "root", deps(null, "theirs")), "theirs");
});
