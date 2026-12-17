import { test } from "node:test";
import assert from "node:assert/strict";
import { prescriptionsWithoutStock, billLinesWithoutPrescription } from "./prescription-exceptions.ts";

const today = "2026-12-17";
const rx = (id, over = {}) => ({
  id, resident_id: "r1", medication_id: "m1", start_date: "2026-12-01", end_date: null, owner_supplied: false, ...over,
});

test("a course with no arrival is listed, an owner-supplied one is not", () => {
  const out = prescriptionsWithoutStock([rx("a"), rx("b", { owner_supplied: true })], [], [], today);
  assert.deepEqual(out.map((o) => o.rx.id), ["a"]);
});

test("an arrival of the same medicine in the period covers it, another medicine does not", () => {
  assert.equal(prescriptionsWithoutStock([rx("a")], [{ medication_id: "m1", date: "2026-11-05" }], [], today).length, 0);
  assert.equal(prescriptionsWithoutStock([rx("a")], [{ medication_id: "m1", date: "2026-10-01" }], [], today).length, 1);
  assert.equal(prescriptionsWithoutStock([rx("a")], [{ medication_id: "m2", date: "2026-12-01" }], [], today).length, 1);
});

test("a bill naming the animal is shown, not counted, and sorts after a course with none", () => {
  const out = prescriptionsWithoutStock(
    [rx("a"), rx("b", { resident_id: "r2" })], [], [{ resident_id: "r1", date: "2026-12-02", bill_id: "x" }], today,
  );
  assert.deepEqual(out.map((o) => [o.rx.id, o.animalBillDates.length]), [["b", 0], ["a", 1]]);
});

test("a long-finished course is not chased", () => {
  assert.equal(prescriptionsWithoutStock([rx("a", { start_date: "2026-01-01", end_date: "2026-01-10" })], [], [], today).length, 0);
});

test("a medicine line is listed unless a shelter-bought course of it covers the date", () => {
  const line = { id: "l", bill_id: "b", medication_id: "m1", resident_id: null, description: null, amount: 1, date: "2026-12-05", supplier: null };
  assert.equal(billLinesWithoutPrescription([line], [rx("a")], today).length, 0);
  assert.equal(billLinesWithoutPrescription([line], [rx("a", { owner_supplied: true })], today).length, 1);
  assert.equal(billLinesWithoutPrescription([{ ...line, medication_id: null }], [rx("a")], today).length, 1);
});
