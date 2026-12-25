import test from "node:test";
import assert from "node:assert/strict";
import { checkNewVisit, checkEditVisit, trimOrNull } from "./visit-form.ts";

const ok = { residentIds: ["r1"], clinicId: "c1", onSite: false, appointmentDateLocal: "2026-12-01T10:30" };

test("a complete booking passes and parses the date", () => {
  const r = checkNewVisit(ok);
  assert.equal(r.ok, true);
  assert.equal(r.appointmentDate.getFullYear(), 2026);
});
test("a booking names its first missing thing, in the order the form asks", () => {
  assert.equal(checkNewVisit({ ...ok, residentIds: [] }).key, "selectResident");
  assert.equal(checkNewVisit({ ...ok, clinicId: null }).key, "clinicOrOnSite");
  assert.equal(checkNewVisit({ ...ok, appointmentDateLocal: "" }).key, "enterDateTime");
  assert.equal(checkNewVisit({ ...ok, appointmentDateLocal: null }).key, "enterDateTime");
  assert.equal(checkNewVisit({ ...ok, appointmentDateLocal: "not a date" }).key, "invalidDate");
});
test("on site stands in for a clinic", () => {
  assert.equal(checkNewVisit({ ...ok, clinicId: null, onSite: true }).ok, true);
});

const edit = { visitId: "v", residentId: "r", costNotesOnly: false, clinicId: "c", onSite: false, appointmentDateLocal: "2026-12-01T10:30", status: "completed" };
test("an edit passes and keeps the status", () => {
  const r = checkEditVisit(edit);
  assert.equal(r.ok, true);
  assert.equal(r.status, "completed");
});
test("an edit with no ids is not found; no status means scheduled", () => {
  assert.equal(checkEditVisit({ ...edit, visitId: null }).key, "notFound");
  assert.equal(checkEditVisit({ ...edit, status: null }).status, "scheduled");
});
test("an edit refuses an unknown status, a missing clinic and a bad date", () => {
  assert.equal(checkEditVisit({ ...edit, status: "done" }).key, "invalidStatus");
  assert.equal(checkEditVisit({ ...edit, clinicId: null }).key, "clinicOrOnSite");
  assert.equal(checkEditVisit({ ...edit, appointmentDateLocal: null }).key, "enterDateTime");
  assert.equal(checkEditVisit({ ...edit, appointmentDateLocal: "x" }).key, "invalidDate");
});
test("a deceased resident's visit (cost and notes only) skips the clinic, date and status rules", () => {
  const r = checkEditVisit({ ...edit, costNotesOnly: true, clinicId: "c", appointmentDateLocal: null, status: "bogus" });
  assert.equal(r.ok, true);
  assert.equal(r.clinicId, null);
});
test("blank text is stored as null, trimmed", () => {
  assert.equal(trimOrNull("  Dr A "), "Dr A");
  assert.equal(trimOrNull("   "), null);
  assert.equal(trimOrNull(5), null);
});

// CR-35: typed times are the shelter's wall clock, whatever zone the server runs in (run with TZ=UTC to prove it).
test("a booking time is read in the shelter's zone, not the server's", () => {
  const r = checkNewVisit(ok);
  assert.equal(r.appointmentDate.toISOString(), "2026-12-01T03:30:00.000Z");
  const e = checkEditVisit(edit);
  assert.equal(e.appointmentDate.toISOString(), "2026-12-01T03:30:00.000Z");
});
