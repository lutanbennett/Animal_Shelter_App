import { test } from "node:test";
import assert from "node:assert/strict";
import { goneRows, replaceGone } from "./drive-mirror-gone.mjs";

const at = "2026-12-18T21:00:00.000Z";
const state = {
  a: { base: "lanna", path: "Residents/x.jpg", gone: "2026-12-11T21:00:00.000Z" },
  b: { base: "lanna", path: "Residents/y.jpg" },
  c: { path: "old.jpg", gone: "2026-12-01T21:00:00.000Z" },
  d: { base: "_platform", path: "p.png", gone: "2026-12-01T21:00:00.000Z" },
};

test("only gone files of a known shelter are reported; a baseless entry is the fallback shelter's", () => {
  const rows = goneRows(state, new Map([["lanna", "s1"]]), at);
  assert.deepEqual(rows.map((r) => [r.gone_drive_id, r.shelter_id]), [["a", "s1"], ["c", "s1"]]);
});

test("a failed upsert never deletes the old list", async () => {
  const calls = [];
  await assert.rejects(
    replaceGone([{ x: 1 }], at, async (m) => {
      calls.push(m);
      throw new Error("down");
    }),
  );
  assert.deepEqual(calls, ["POST"]);
});
