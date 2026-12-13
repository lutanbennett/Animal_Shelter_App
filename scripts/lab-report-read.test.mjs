import assert from "node:assert/strict";
import { test } from "node:test";
import { comparableRead, flattenFields, readProblems, visitChoice } from "./lib/lab-report-read.mjs";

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

test("a plan may leave the visit out; a half-made one is still refused", () => {
  assert.equal(visitChoice(undefined), "none");
  assert.equal(visitChoice(null), "none");
  assert.equal(visitChoice({ id: "x" }), "existing");
  assert.equal(visitChoice({ create: {} }), "create");
  for (const bad of [{}, "none", false, ""]) assert.equal(visitChoice(bad), null);
});

test("with no visit the lab's clinic is not counted as corrected", () => {
  const read = { model: "m", text: "t", fields: { resident: "R-1", clinic: "Some Lab" } };
  assert.deepEqual(comparableRead(read, "none").fields, { resident: "R-1" });
  assert.equal(comparableRead(read, "existing"), read);
  assert.equal(read.fields.clinic, "Some Lab");
});
