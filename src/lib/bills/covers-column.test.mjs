import { test } from "node:test";
import assert from "node:assert/strict";
import { showCoversColumn } from "./covers-column.ts";

test("no bill covers a month: no Covers column", () => {
  assert.equal(showCoversColumn([{ covers_month: null }, {}]), false);
  assert.equal(showCoversColumn([]), false);
});

test("one bill covers a month: the Covers column shows", () => {
  assert.equal(showCoversColumn([{ covers_month: null }, { covers_month: "2026-03-01" }]), true);
});
