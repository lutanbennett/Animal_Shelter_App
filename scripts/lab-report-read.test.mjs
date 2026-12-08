import assert from "node:assert/strict";
import { test } from "node:test";
import { flattenFields, readProblems } from "./lib/lab-report-read.mjs";

test("flattens panels, uses the database's spelling of a type, and leaves blanks out", () => {
  assert.deepEqual(
    flattenFields({ resident: "r-0001", date: "2026-01-03", clinic: " ", tests: [{ type: "cbc", results: " ok " }] }, ["CBC"]),
    { resident: "R-0001", date: "2026-01-03", "test:CBC": "ok" },
  );
  assert.deepEqual(flattenFields(), {});
});

test("refuses a read that would keep nothing", () => {
  assert.deepEqual(readProblems({ model: "m", text: "words", fields: {} }), []);
  assert.equal(readProblems(undefined).length, 1);
  assert.equal(readProblems({ model: "m", text: "  ", fields: {}, at: "noon" }).length, 2);
});
