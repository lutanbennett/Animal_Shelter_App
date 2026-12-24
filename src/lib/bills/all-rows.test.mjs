import test from "node:test";
import assert from "node:assert/strict";
import { allRows, allRowsResult } from "./export.ts";

const source = (n) => async (from, to) => ({ data: Array.from({ length: n }, (_, i) => ({ v: 1, i })).slice(from, to + 1), error: null });

// The Expenses page once read one page of 1000 and summed it, so its total fell short of the explorer's.
test("more than 1000 rows are all read and summed", async () => {
  const rows = await allRows(source(2500));
  assert.equal(rows.length, 2500);
  assert.equal(rows.reduce((s, r) => s + r.v, 0), 2500);
});

test("exactly one full page still asks for the next", async () => {
  assert.equal((await allRows(source(1000))).length, 1000);
});

test("a failed read comes back as an error, not a short list", async () => {
  const r = await allRowsResult(async () => ({ data: null, error: { message: "boom" } }));
  assert.equal(r.data, null);
  assert.equal(r.error.message, "boom");
});
