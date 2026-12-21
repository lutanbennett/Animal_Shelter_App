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

test("a day not on the calendar is refused: 31 and 30 February, 29 February in a non-leap year", () => {
  for (const date of ["2026-02-31", "2026-02-30", "2027-02-29", "2026-04-31", "2026-13-01"]) {
    assert.equal(checkBloodTest({ ...good, date }, now).key, "invalidDate", date);
  }
  assert.equal(checkBloodTest({ ...good, date: "2024-02-29" }, now).ok, true);
});
