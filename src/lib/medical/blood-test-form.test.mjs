import test from "node:test";
import assert from "node:assert/strict";
import { checkBloodTest } from "./blood-test-form.ts";

const now = new Date("2026-12-19T05:00:00Z");
const good = { residentId: "r", bloodTestTypeId: "t", date: "2026-12-10" };

test("a past date passes", () => assert.equal(checkBloodTest(good, now).ok, true));
test("the missing field is named, resident first", () => {
  assert.equal(checkBloodTest({ ...good, residentId: "" }, now).key, "missingResident");
  assert.equal(checkBloodTest({ ...good, bloodTestTypeId: null }, now).key, "selectType");
  assert.equal(checkBloodTest({ ...good, date: "" }, now).key, "enterDate");
});
test("a date that is not a real day is invalid", () => {
  assert.equal(checkBloodTest({ ...good, date: "10/12/2026" }, now).key, "invalidDate");
});
test("a future date is refused, today is allowed", () => {
  assert.equal(checkBloodTest({ ...good, date: "2027-01-01" }, now).key, "dateInFuture");
  assert.equal(checkBloodTest({ ...good, date: "2026-12-19" }, now).ok, true);
});

// Found, not changed (a refactor keeps behaviour): "2026-02-31" is accepted, because JS rolls it to 3 March and isIsoDate only checks the shape.
test("KNOWN GAP: an impossible day such as 2026-02-31 is accepted today", () => {
  assert.equal(checkBloodTest({ ...good, date: "2026-02-31" }, now).ok, true);
});
