import test from "node:test";
import assert from "node:assert/strict";
import { addLinkFor } from "./access.ts";

// A login that is Admin answers yes to everything, so these read the links a button leads to (#nodoc t50, 2026-12-20).
const admin = { isAdmin: true, cells: {} };
const row = (record_type, extra = {}) => ({ record_type, record_id: "rec-1", record_date: null, amount: null, resident_id: "res-1", subject: null, ...extra });

test("a bill's button names the bill in the address, so an old bill not on the list is still shown", () => {
  for (const t of ["bill_typed", "bill_delivery", "bill_maintenance"]) {
    assert.equal(addLinkFor(admin, row(t)), "/bills/list?bill=rec-1#bill-rec-1");
  }
});
test("a blood test opens the resident's Blood Tests at that test; a photo opens the resident's Photos", () => {
  assert.equal(addLinkFor(admin, row("blood_test")), "/residents/res-1/blood-tests#blood-test-rec-1");
  assert.equal(addLinkFor(admin, row("resident_photo")), "/residents/rec-1/photos");
  assert.equal(addLinkFor(admin, row("clinic_visit")), "/clinic-visits/rec-1");
});
test("a login with no cards is offered no button", () => {
  const none = { isAdmin: false, cells: {} };
  for (const t of ["bill_typed", "blood_test", "clinic_visit", "resident_photo"]) assert.equal(addLinkFor(none, row(t)), null);
});
