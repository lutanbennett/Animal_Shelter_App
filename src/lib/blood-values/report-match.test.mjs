import { test } from "node:test";
import assert from "node:assert/strict";
import { reportMismatches } from "./report-match.ts";

const mom = { name: "Mom (Coffee)", thaiName: "แม่", otherNames: "Mocha, Momo", species: "Dog", sex: "Female" };
const fields = (patient, animal = mom) => reportMismatches(patient, animal).map((m) => m.field);

test("a matching report says nothing", () => {
  assert.deepEqual(fields({ names: ["Coffee"], species: "Canine", sex: "FS" }), []);
  assert.deepEqual(fields({ names: ["แม่"], species: "สุนัข", sex: "เมีย" }), []);
  assert.deepEqual(fields({ names: ["MOMO"] }), []);
});

test("any one of the report's names is enough", () => {
  assert.deepEqual(fields({ names: ["Siri Hospital", "Mom"] }), []);
});

test("another name, a close spelling, species and sex are each reported", () => {
  assert.deepEqual(fields({ names: ["Mon"] }), ["name"]);
  assert.deepEqual(fields({ names: ["Lucky"], species: "Feline", sex: "M" }), ["name", "species", "sex"]);
});

test("a word it does not know is 'cannot tell', not a pass", () => {
  assert.deepEqual(reportMismatches({ species: "Lagomorph" }, mom), [
    { field: "species", onReport: "Lagomorph", onRecord: "Dog", unrecognised: true },
  ]);
});

test("what is not printed, or not on the record, is not compared", () => {
  assert.deepEqual(fields({}), []);
  assert.deepEqual(fields({ names: [""], species: " ", sex: "Unknown" }), []);
  assert.deepEqual(fields({ species: "Cat", sex: "M" }, { name: "X", species: null, sex: null }), []);
});
