import { test } from "node:test";
import assert from "node:assert/strict";
import { monthClause, parseFlatFilter } from "./flat-filter.ts";

test("junk in the address is ignored", () => {
  assert.deepEqual(parseFlatFilter({ category: "x", month: "2026-13", type: "nope", q: "  a " }), { q: "a", category: "", month: "", type: "" });
});

test("December runs to the first of January", () => {
  assert.match(monthClause("2026-12"), /date_taken\.lt\.2027-01-01/);
  assert.match(monthClause("2026-11"), /uploaded_at\.gte\.2026-11-01T00:00:00\+07:00/);
});
