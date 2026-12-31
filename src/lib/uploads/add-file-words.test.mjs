import assert from "node:assert/strict";
import { test } from "node:test";
import { notFiledKey, visitLabel } from "./add-file-words.ts";

test("a visit is listed by its date, not the stored timestamp", () => {
  const v = { appointment_date: "2026-12-18T02:00:00+00:00", reason: "Vet visit" };
  assert.equal(visitLabel(v, "en"), "18 Dec 2026 · Vet visit");
  assert.equal(visitLabel({ ...v, reason: null }, "th"), "18 ธ.ค. 2569");
});

test("only a clinic report is said to be not filed on a visit", () => {
  assert.equal(notFiledKey("general_bill", true), "stagedNotSavedBill");
  assert.equal(notFiledKey("resident_photo", false), "stagedNotSavedPhoto");
  assert.equal(notFiledKey("clinic_visit_report", false), "stagedNotFiled");
});
