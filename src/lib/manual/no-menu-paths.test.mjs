// #nvsix t9: the manual names pages, never a path through a menu that no longer exists.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("manual en.ts names no Management, Operations or Settings menu path", () => {
  const src = readFileSync(new URL("./en.ts", import.meta.url), "utf8");
  assert.deepEqual(src.match(/(Management|Operations|Settings) →/g) ?? [], []);
});
