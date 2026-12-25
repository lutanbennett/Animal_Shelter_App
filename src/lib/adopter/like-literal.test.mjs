import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// CR-04: no public form may build an ilike pattern by its own replace(); likeLiteral() is the one escape.
test("the anonymous update form matches email through likeLiteral", () => {
  const src = readFileSync("src/app/adopt/update/actions.ts", "utf8");
  assert.match(src, /likeLiteral\(/);
  assert.doesNotMatch(src, /replace\(\/\[%_\]\/g/);
});

test("likeLiteral escapes %, _ and *", () => {
  const src = readFileSync("src/lib/adopter/scope.ts", "utf8");
  const m = src.match(/export function likeLiteral[^{]*\{\s*return ([^;]+);/);
  assert.ok(m);
  const like = new Function("email", `return ${m[1]};`);
  assert.equal(like("a_b%c*d@x.invalid"), "a\\_b\\%c\\*d@x.invalid");
});

test("the report-an-animal action throttles and checks the trap before the photo is stored", () => {
  const src = readFileSync("src/app/services/report-animal/actions.ts", "utf8");
  const gate = src.indexOf("allow(await callerKey())");
  assert.ok(gate > 0 && src.indexOf('get("website")') > 0);
  assert.ok(gate < src.indexOf("storeReportPhoto(requestId"));
});
